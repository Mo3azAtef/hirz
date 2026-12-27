import { kasperskyLookup } from '@/lib/services/kaspersky'
import { urlhausLookup } from '@/lib/services/urlhaus'
import {
  aggregateSeverity,
  analyzeDomainHeuristics,
  analyzeUrlHeuristics,
  isSoftSignal,
  parseHttpUrl,
} from '@/lib/services/url-heuristics'
import type { ScanReport, Severity, SourceResult } from '@/lib/types'

function verdictFromSources(sources: SourceResult[], heuristicSeverity: Severity | null): { verdict: string; severity: Severity } {
  const zones = sources.map((source) => (source.status === 'ok' ? String(source.verdict || '').toLowerCase() : ''))
  const has = (pattern: RegExp) => zones.some((zone) => pattern.test(zone))

  if (has(/malicious|malware|phishing|botnet/)) return { verdict: 'malicious', severity: 'critical' }
  if (has(/suspicious|possibly_suspicious|adware/)) return { verdict: 'suspicious', severity: 'high' }
  if (has(/^clean$/)) {
    if (heuristicSeverity && ['critical', 'high', 'medium'].includes(heuristicSeverity)) {
      return { verdict: 'caution', severity: heuristicSeverity === 'critical' ? 'high' : heuristicSeverity }
    }
    return { verdict: 'clean', severity: 'none' }
  }
  if (heuristicSeverity && ['critical', 'high'].includes(heuristicSeverity)) {
    return { verdict: 'suspicious_signals', severity: heuristicSeverity }
  }
  if (heuristicSeverity === 'medium') return { verdict: 'caution', severity: 'medium' }
  if (heuristicSeverity === 'low') return { verdict: 'unclear', severity: 'low' }
  return { verdict: 'unknown', severity: 'unknown' }
}

export function buildUrlRecommendations(verdict: string, sources: SourceResult[]): string[] {
  const recommendations: string[] = []
  const notConfigured = sources.filter((source) => source.status === 'not_configured').map((source) => source.label)
  const errored = sources.filter((source) => source.status === 'error').map((source) => source.label)

  if (verdict === 'malicious') {
    recommendations.push('لا تفتح الرابط ولا تدخل بياناتك فيه، واحذف الرسالة التي وصل منها إن وجدت.')
    recommendations.push('إذا فتحت الرابط وأدخلت بياناتك، غيّر كلمة المرور فورًا من جهاز آخر وفعّل المصادقة الثنائية.')
    recommendations.push('أبلغ عن الرابط عبر مركز الإبلاغ عن التهديدات في حِرْز أو لدى الجهة المنتحَلة.')
  } else if (verdict === 'suspicious' || verdict === 'suspicious_signals' || verdict === 'caution') {
    recommendations.push('تجنّب فتح الرابط أو إدخال أي بيانات فيه حتى تتحقق من الجهة عبر قناتها الرسمية.')
    recommendations.push('إذا كان الرابط يدّعي أنه من بنك أو جهة حكومية، ادخل إلى حسابك من التطبيق الرسمي مباشرة.')
  } else if (verdict === 'clean') {
    recommendations.push('لم تُظهر المصادر المتاحة تهديدًا معروفًا، لكن هذا لا يضمن أن الموقع صادق أو أن صفحته لم تُخترق مؤخرًا.')
    recommendations.push('لا تدخل بيانات بنكية أو رموز تحقق في صفحة وصلت إليها من رابط خارجي.')
  } else {
    recommendations.push('النتيجة غير حاسمة. لا تفتح الرابط قبل التحقق من الجهة المرسلة.')
  }

  if (notConfigured.length > 0) {
    recommendations.push(`لم يتم الاستعلام عن: ${notConfigured.join('، ')} لعدم إعداد مفاتيحها على الخادم.`)
  }
  if (errored.length > 0) {
    recommendations.push(`تعذر الحصول على رد من: ${errored.join('، ')}. أعد المحاولة لاحقًا.`)
  }
  recommendations.push('هذه النتيجة مساعدة فقط ولا تكفي وحدها للحكم على سلامة الموقع.')
  return recommendations
}

export async function runUrlScan(rawInput: string): Promise<{ ok: true; report: ScanReport } | { ok: false; error: string; status: number }> {
  const parsed = parseHttpUrl(rawInput)
  if (!parsed.ok) return { ok: false, error: parsed.error, status: 400 }

  const { url, normalized, hostname, domain, isIpHost } = parsed.value
  const signals = [
    ...analyzeUrlHeuristics(parsed.value),
    ...(isIpHost ? [] : analyzeDomainHeuristics(hostname)),
  ]

  const lookupTarget = hostname || domain
  // Kaspersky's URL lookup rejects bare origins ("example.com/" has no path); the domain lookup covers those.
  const hasUrlPath = url.pathname !== '/' || Boolean(url.search)
  const [kasperskyUrl, kasperskyDomain, urlhaus] = await Promise.all([
    hasUrlPath ? kasperskyLookup('url', normalized) : Promise.resolve(null),
    isIpHost ? kasperskyLookup('ip', hostname) : kasperskyLookup('domain', domain),
    urlhausLookup(normalized),
  ])

  const sources: SourceResult[] = [
    ...(kasperskyUrl ? [kasperskyUrl] : []),
    { ...kasperskyDomain, label: `${kasperskyDomain.label} (النطاق ${lookupTarget})` },
    urlhaus,
  ]

  const verifiedClean = sources.some((source) => source.status === 'ok' && String(source.verdict || '').toLowerCase() === 'clean')
  const relevantSignals = verifiedClean ? signals.filter((signal) => !isSoftSignal(signal.code)) : signals
  const heuristicSeverity = aggregateSeverity(relevantSignals, [])
  const { verdict, severity } = verdictFromSources(sources, relevantSignals.length ? heuristicSeverity : null)

  const reasons: string[] = []
  for (const source of sources) {
    if (source.status === 'ok' && source.verdict && !['clean', 'unknown'].includes(source.verdict)) {
      reasons.push(`${source.label}: ${source.detail}`)
    }
    if (source.status === 'not_configured') {
      reasons.push(`${source.label}: لم يتم إعداده على الخادم.`)
    }
    if (source.status === 'error') {
      reasons.push(`${source.label}: ${source.detail}`)
    }
  }
  for (const signal of relevantSignals) reasons.push(signal.message)

  const report: ScanReport = {
    type: 'url',
    target: normalized,
    targetDetail: hostname,
    verdict,
    severity,
    source: sources.filter((s) => s.status === 'ok').map((s) => s.source).join('+') || 'heuristics',
    sources,
    reasons: reasons.slice(0, 24),
    recommendations: buildUrlRecommendations(verdict, sources),
    meta: {
      normalizedUrl: normalized,
      hostname,
      domain,
      protocol: url.protocol,
      signals: relevantSignals,
      port: url.port || null,
      kaspersky: {
        configured: kasperskyDomain.status !== 'not_configured',
        urlZone: kasperskyUrl?.raw?.zone ?? null,
      },
    },
    createdAt: new Date().toISOString(),
  }

  return { ok: true, report }
}
