import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { aiChat, extractJson } from '@/lib/services/ai'
import { parseHttpUrl } from '@/lib/services/url-heuristics'
import { runUrlScan } from '@/lib/services/scan-url'
import { searchWeb } from '@/lib/services/web-search'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import type { ScanReport } from '@/lib/types'

export const runtime = 'nodejs'
export const maxDuration = 120

const VERDICTS = {
  true: 'صحيح',
  partly_true: 'صحيح جزئيًا',
  misleading: 'مضلل',
  false: 'غير صحيح',
  unproven: 'غير مثبت',
  outdated: 'قديم أو خارج السياق',
  needs_more_evidence: 'يحتاج إلى مزيد من الأدلة',
} as const

type VerdictKey = keyof typeof VERDICTS

const schema = z.object({
  input: z.string().trim().min(5, 'أدخل نص الادعاء أو الرابط (5 أحرف على الأقل).').max(6000, 'النص طويل جدًا (الحد 6000 حرف).'),
  mode: z.enum(['text', 'link']).optional().default('text'),
})

interface EvidenceItem {
  point: string
  source_title?: string
  source_url?: string
  source_date?: string
}

interface FactSource {
  title: string
  publisher?: string
  url: string
  published_at?: string
  role?: string
  checked_at?: string
}

interface AiFactJson {
  verdict?: string
  claim_summary?: string
  explanation?: string
  key_claims?: string[]
  supporting_evidence?: EvidenceItem[]
  opposing_evidence?: EvidenceItem[]
  sources?: FactSource[]
  dates_note?: string
  confidence?: number
  limitations?: string
  sharing_advice?: string
}

function normalizeVerdict(raw: unknown, text: string): VerdictKey {
  const value = String(raw || '').toLowerCase().trim()
  if (value in VERDICTS) return value as VerdictKey
  const found = (Object.entries(VERDICTS) as Array<[VerdictKey, string]>).find(([, label]) => text.includes(label))
  return found ? found[0] : 'needs_more_evidence'
}

function normalizeUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw)
    if (!/^https?:$/.test(parsed.protocol)) return null
    return parsed.toString()
  } catch {
    return null
  }
}

// Only URLs that came from the internal search (or the user's own link) may be cited, so a model cannot invent sources.
function sanitizeSources(list: unknown, fallback: { title: string; url: string }[], allowed: Set<string>): FactSource[] {
  const seen = new Set<string>()
  const out: FactSource[] = []
  const push = (source: FactSource) => {
    const normalized = normalizeUrl(source.url)
    if (!normalized || seen.has(normalized)) return
    seen.add(normalized)
    out.push({ ...source, url: normalized })
  }
  if (Array.isArray(list)) {
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      const source = item as Record<string, unknown>
      if (typeof source.url !== 'string') continue
      const normalized = normalizeUrl(source.url)
      if (!normalized || !allowed.has(normalized)) continue
      push({
        title: typeof source.title === 'string' && source.title ? source.title : normalized,
        publisher: typeof source.publisher === 'string' ? source.publisher : undefined,
        url: normalized,
        published_at: typeof source.published_at === 'string' ? source.published_at : undefined,
        role: typeof source.role === 'string' ? source.role : undefined,
        checked_at: typeof source.checked_at === 'string' ? source.checked_at : new Date().toISOString().slice(0, 10),
      })
    }
  }
  for (const item of fallback) push({ title: item.title, url: item.url, checked_at: new Date().toISOString().slice(0, 10) })
  return out.slice(0, 12)
}

function sanitizeEvidence(list: unknown, allowed: Set<string>): EvidenceItem[] {
  if (!Array.isArray(list)) return []
  return list
    .filter((item) => item && typeof item === 'object' && typeof (item as EvidenceItem).point === 'string')
    .slice(0, 8)
    .map((item) => {
      const entry = item as Record<string, unknown>
      const rawUrl = typeof entry.source_url === 'string' ? normalizeUrl(entry.source_url) : null
      return {
        point: String(entry.point).slice(0, 700),
        source_title: typeof entry.source_title === 'string' ? entry.source_title : undefined,
        source_url: rawUrl && allowed.has(rawUrl) ? rawUrl : undefined,
        source_date: typeof entry.source_date === 'string' ? entry.source_date : undefined,
      }
    })
}

const SYSTEM_PROMPT = [
  'أنت محلل تحقق من المعلومات في منصة حِرْز. مهمتك تقييم الادعاءات اعتمادًا على بحث ويب حقيقي ومصادر قابلة للمراجعة.',
  'قواعد إلزامية:',
  '1) اعتمد على نتائج البحث المرفقة في الطلب كمصادر أولية، ولا تعتمد على معرفتك التدريبية للأحداث الحديثة، ولا تخترع نتائج بحث أو روابط.',
  '2) لا تخترع أي مصدر أو رابط أو اقتباس. إذا لم تجد دليلًا كافيًا فاذكر ذلك صراحةً واختر التصنيف "needs_more_evidence" أو "unproven".',
  '3) فرّق بين الرأي والادعاء القابل للتحقق، وتحقّق من التواريخ (تاريخ النشر مقابل تاريخ الحدث).',
  '4) لا تصف الخبر بأنه كاذب لمجرد عدم العثور عليه.',
  '5) أعد الإجابة بصيغة JSON صالحة فقط حسب المخطط المطلوب، دون أي نص خارج JSON.',
  '6) اجعل الإجابة موجزة: 3 مصادر كحد أقصى، ونقطتان لكل من الأدلة المؤيدة والمعارضة، وشرح لا يتجاوز 100 كلمة. لا تكرر الروابط الطويلة (مثل روابط Google News) في أكثر من موضع.',
  'المخطط:',
  '{"verdict":"true|partly_true|misleading|false|unproven|outdated|needs_more_evidence","claim_summary":"...","explanation":"شرح عربي واضح بصيغة ماركداون مبسطة","key_claims":["..."],"supporting_evidence":[{"point":"...","source_title":"...","source_url":"https://...","source_date":"YYYY-MM-DD أو غير معروف"}],"opposing_evidence":[...],"sources":[{"title":"...","publisher":"...","url":"https://...","published_at":"...","role":"تأييد أو نفي أو سياق","checked_at":"YYYY-MM-DD"}],"dates_note":"...","confidence":0-100,"limitations":"...","sharing_advice":"..."}',
].join('\n')

export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const limited = checkRateLimit(`fact-check:${ip}`, 8, 10 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json({ error: 'تجاوزت حد عمليات التحقق المسموحة. حاول بعد قليل.' }, { status: 429 })
  }

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة.' }, { status: 400 })
  }

  const input = parsed.data.input
  const looksLikeLink = parsed.data.mode === 'link' || /^\s*https?:\/\/\S+\s*$/i.test(input)

  let linkReport: ScanReport | null = null
  if (looksLikeLink) {
    const urlCandidate = input.trim()
    if (!parseHttpUrl(urlCandidate).ok) {
      return NextResponse.json({ error: 'صيغة الرابط غير صحيحة.' }, { status: 400 })
    }
    const scan = await runUrlScan(urlCandidate)
    if (scan.ok) linkReport = scan.report
  }

  const today = new Date().toISOString().slice(0, 10)
  const searchQuery = looksLikeLink
    ? [linkReport?.targetDetail, input.trim()].filter(Boolean).join(' ').slice(0, 300)
    : input.slice(0, 300)
  const webResults = await searchWeb(searchQuery)
  const allowedSourceUrls = new Set(
    [...webResults.map((item) => normalizeUrl(item.url)), looksLikeLink ? normalizeUrl(input.trim()) : null].filter(
      (url): url is string => Boolean(url),
    ),
  )
  const webContext =
    webResults.length > 0
      ? [
          'نتائج بحث ويب أولية جُمعت آليًا (قد تكون غير دقيقة أو ناقصة؛ تحقق منها ولا تخترع مصادر خارجها، وانسخ روابط المصادر حرفيًا كما وردت هنا دون اختصارها إلى الصفحة الرئيسية):',
          ...webResults.slice(0, 8).map(
            (item, index) =>
              `${index + 1}) ${item.title}${item.publisher ? ` — ${item.publisher}` : ''}${item.publishedAt ? ` — ${item.publishedAt}` : ''}\n   ${item.url}\n   ${item.snippet.slice(0, 300)}`,
          ),
        ].join('\n')
      : 'لم يُرجع البحث الآلي نتائج. إن لم تكفِ معرفتك العامة للحقيقة المستقرة فاذكر ذلك في limitations واختر needs_more_evidence.'

  const prompt = looksLikeLink
    ? [
        `رابط خبر/منشور للتحقق: ${input.trim()}`,
        '',
        'ملاحظة: تم فحص سمعة الرابط آليًا. سلامة النطاق لا تعني صحة الخبر، وضعف سمعته لا تعني تلقائيًا أن كل محتواه مزيف. افصل بين الاثنين.',
        linkReport
          ? `نتيجة فحص الرابط: التصنيف=${linkReport.verdict}، الخطورة=${linkReport.severity}، النطاق=${linkReport.targetDetail || ''}.`
          : '',
        'تحقق من الادعاء الأساسي في الرابط بمقارنته مع مصادر مستقلة، وابحث عن تاريخ النشر مقابل تاريخ الواقعة. إن تعذر الوصول إلى محتوى الرابط فقل ذلك صراحةً.',
        '',
        webContext,
        `تاريخ اليوم: ${today}`,
      ]
        .filter(Boolean)
        .join('\n')
    : [
        `الادعاء أو النص المطلوب التحقق منه:\n"""${input}"""`,
        '',
        'حدّد الادعاء الأساسي وفكّكه إلى ادعاءات قابلة للتحقق، واستخدم نتائج البحث المرفقة لأدلة مؤيدة ومعارضة من مصادر مستقلة، ثم أعد التقرير وفق المخطط.',
        '',
        webContext,
        `تاريخ اليوم: ${today}`,
      ].join('\n')

  const result = await aiChat({
    system: SYSTEM_PROMPT,
    prompt,
    maxTokens: 6000,
    temperature: 0.1,
    timeoutMs: 90000,
  })

  if (!result.ok) {
    return NextResponse.json(
      {
        aiAvailable: false,
        message: result.message,
        code: result.code,
        linkReport,
      },
      { status: 200 },
    )
  }

  const json = extractJson<AiFactJson>(result.text)
  const fallbackSources = [
    ...result.sources.map((source) => ({ title: source.title, url: source.url })),
    ...webResults.map((item) => ({ title: item.title, url: item.url })),
  ]

  if (!json) {
    return NextResponse.json({
      aiAvailable: true,
      provider: result.provider,
      model: result.model,
      linkReport,
      report: {
        verdict: 'needs_more_evidence',
        verdictLabel: VERDICTS.needs_more_evidence,
        claimSummary: input.slice(0, 240),
        explanation: /^\s*[{\[]/.test(result.text)
          ? 'تعذر تنظيم إجابة النموذج بالكامل، لذلك لم يُعتمد تصنيف نهائي. أعد المحاولة للحصول على تقرير منظم.'
          : result.text,
        keyClaims: [],
        supportingEvidence: [],
        opposingEvidence: [],
        sources: sanitizeSources([], fallbackSources, allowedSourceUrls),
        datesNote: 'لم يتوفر تحليل منظم للتواريخ.',
        confidence: 0,
        limitations: 'أعاد النموذج إجابة غير منظمة، لذلك لم يُعتمد تصنيف نهائي.',
        sharingAdvice: 'لا تشارك المحتوى قبل التحقق منه من مصدر مستقل.',
        checkedAt: new Date().toISOString(),
      },
    })
  }

  const verdictKey = normalizeVerdict(json.verdict, result.text)
  const rawConfidence = Number(json.confidence)
  const confidence = Number.isFinite(rawConfidence)
    ? Math.max(0, Math.min(100, Math.round(rawConfidence <= 1 ? rawConfidence * 100 : rawConfidence)))
    : 0

  return NextResponse.json({
    aiAvailable: true,
    provider: result.provider,
    model: result.model,
    linkReport,
    report: {
      verdict: verdictKey,
      verdictLabel: VERDICTS[verdictKey],
      claimSummary: typeof json.claim_summary === 'string' ? json.claim_summary.slice(0, 600) : input.slice(0, 240),
      explanation: typeof json.explanation === 'string' ? json.explanation : '',
      keyClaims: Array.isArray(json.key_claims) ? json.key_claims.filter((c) => typeof c === 'string').slice(0, 8) : [],
      supportingEvidence: sanitizeEvidence(json.supporting_evidence, allowedSourceUrls),
      opposingEvidence: sanitizeEvidence(json.opposing_evidence, allowedSourceUrls),
      sources: sanitizeSources(json.sources, fallbackSources, allowedSourceUrls),
      datesNote: typeof json.dates_note === 'string' ? json.dates_note : '',
      confidence,
      limitations:
        typeof json.limitations === 'string' && json.limitations
          ? json.limitations
          : 'التحقق الآلي لا يغني عن مراجعة المصادر الأصلية.',
      sharingAdvice:
        typeof json.sharing_advice === 'string' && json.sharing_advice
          ? json.sharing_advice
          : 'شارك المصدر الرسمي بدلًا من المنشور المتداول عند التعليق على الخبر.',
      checkedAt: new Date().toISOString(),
    },
  })
}
