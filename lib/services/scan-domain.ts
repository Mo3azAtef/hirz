import { kasperskyLookup } from '@/lib/services/kaspersky'
import { aggregateSeverity, analyzeDomainHeuristics, isSoftSignal } from '@/lib/services/url-heuristics'
import { buildUrlRecommendations } from '@/lib/services/scan-url'
import type { ScanReport, Severity, SourceResult } from '@/lib/types'

const DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9\u0600-\u06FF](?:[a-z0-9\u0600-\u06FF-]{0,61}[a-z0-9\u0600-\u06FF])?\.)+[a-z\u0600-\u06FF]{2,63}$/i

export function isValidDomain(value: string) {
  const clean = value.trim().toLowerCase().replace(/\.$/, '')
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.includes('/')) return false
  return DOMAIN_RE.test(clean)
}

export function isValidIp(value: string) {
  const v4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/
  if (v4.test(value)) return true
  // IPv6 (non-exhaustive but rejects junk)
  const v6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|::([0-9a-fA-F]{1,4}:){0,6}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,4}:([0-9a-fA-F]{1,4}:){0,3}[0-9a-fA-F]{1,4})$/
  return v6.test(value)
}

export async function runDomainScan(
  rawValue: string,
  kind: 'domain' | 'ip',
): Promise<{ ok: true; report: ScanReport } | { ok: false; error: string; status: number }> {
  const value = rawValue.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')

  if (kind === 'domain' && !isValidDomain(value)) {
    return { ok: false, error: 'أدخل نطاقًا صحيحًا مثل example.com دون مسار أو بروتوكول.', status: 400 }
  }
  if (kind === 'ip' && !isValidIp(value)) {
    return { ok: false, error: 'أدخل عنوان IP صحيحًا (IPv4 أو IPv6).', status: 400 }
  }

  const signals = kind === 'domain' ? analyzeDomainHeuristics(value) : []
  const kaspersky = await kasperskyLookup(kind, value)
  const sources: SourceResult[] = [kaspersky]

  const kasperskyClean = kaspersky.status === 'ok' && String(kaspersky.verdict || '').toLowerCase() === 'clean'
  const relevantSignals = kasperskyClean ? signals.filter((signal) => !isSoftSignal(signal.code)) : signals
  const heuristicSeverity: Severity | null = relevantSignals.length ? aggregateSeverity(relevantSignals) : null
  let verdict = 'unknown'
  let severity: Severity = 'unknown'

  if (kaspersky.status === 'ok') {
    const zoneVerdict = String(kaspersky.verdict || 'unknown')
    if (['malicious', 'suspicious', 'possibly_suspicious'].includes(zoneVerdict)) {
      verdict = zoneVerdict
      severity = kaspersky.raw?.zone === 'Red' ? 'critical' : kaspersky.raw?.zone === 'Orange' ? 'high' : 'medium'
    } else if (zoneVerdict === 'clean') {
      if (heuristicSeverity && ['critical', 'high', 'medium'].includes(heuristicSeverity)) {
        verdict = 'caution'
        severity = heuristicSeverity
      } else {
        verdict = 'clean'
        severity = 'none'
      }
    }
  } else if (heuristicSeverity && ['critical', 'high'].includes(heuristicSeverity)) {
    verdict = 'suspicious_signals'
    severity = heuristicSeverity
  } else if (heuristicSeverity === 'medium') {
    verdict = 'caution'
    severity = 'medium'
  }

  const reasons: string[] = []
  if (kaspersky.status === 'ok') reasons.push(kaspersky.detail || '')
  if (kaspersky.status === 'not_configured') reasons.push('Kaspersky OpenTIP: لم يتم إعداد المفتاح على الخادم بعد.')
  if (kaspersky.status === 'error') reasons.push(`Kaspersky OpenTIP: ${kaspersky.detail}`)
  if (kaspersky.status === 'not_found') reasons.push('Kaspersky OpenTIP: لا توجد بيانات معروفة عن هذا العنصر.')
  for (const signal of relevantSignals) reasons.push(signal.message)

  const report: ScanReport = {
    type: kind,
    target: value,
    targetDetail: kind === 'domain' ? 'Domain reputation' : 'IP reputation',
    verdict,
    severity,
    source: kaspersky.status === 'ok' ? 'kaspersky' : 'heuristics',
    sources,
    reasons: reasons.filter(Boolean),
    recommendations: buildUrlRecommendations(verdict, sources),
    meta: {
      kind,
      signals: relevantSignals,
      zone: kaspersky.raw?.zone ?? null,
      category: kaspersky.raw?.category ?? null,
      lastSeen: kaspersky.raw?.lastSeen ?? null,
      firstSeen: kaspersky.raw?.firstSeen ?? null,
      statistics: kaspersky.raw?.statistics ?? null,
    },
    createdAt: new Date().toISOString(),
  }

  return { ok: true, report }
}

export function buildDomainRecommendations(verdict: string, sources: SourceResult[]) {
  return buildUrlRecommendations(verdict, sources)
}
