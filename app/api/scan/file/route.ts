import { createHash } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { kasperskyLookup } from '@/lib/services/kaspersky'
import { extensionOf, sniffFileType } from '@/lib/services/file-type'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import type { ScanReport, Severity, SourceResult } from '@/lib/types'

export const runtime = 'nodejs'
export const maxDuration = 30

const MAX_BYTES = 20 * 1024 * 1024 // 20 MB

export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const limited = checkRateLimit(`scan-file:${ip}`, 15, 10 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json({ error: 'تجاوزت حد عدد عمليات فحص الملفات. حاول بعد قليل.' }, { status: 429 })
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: 'تعذر قراءة الملف المرسل.' }, { status: 400 })
  }

  const file = formData.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'لم يصل أي ملف. اختر ملفًا ثم أعد المحاولة.' }, { status: 400 })
  }
  if (file.size === 0) {
    return NextResponse.json({ error: 'الملف فارغ ولا يمكن فحصه.' }, { status: 400 })
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'حجم الملف يتجاوز الحد المسموح (20 ميجابايت).' }, { status: 413 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  // Only a 64KB sample is used for magic-byte detection; the file itself is never stored.
  const sniffed = sniffFileType(buffer.subarray(0, 65536))
  const sha256 = createHash('sha256').update(buffer).digest('hex')
  const sha1 = createHash('sha1').update(buffer).digest('hex')
  const ext = extensionOf(file.name || '')
  const safeName = (file.name || 'file').replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 120)

  const reasons: string[] = []
  let severityFromHeuristics: Severity | null = null

  const extensionMismatch = ext && sniffed.extensions.length > 0 && !sniffed.extensions.includes(ext)
  if (extensionMismatch) {
    reasons.push(`امتداد الملف (${ext}) لا يطابق محتواه الفعلي (${sniffed.label}).`)
    severityFromHeuristics = 'high'
  }
  if (sniffed.risky) {
    reasons.push(`نوع الملف الفعلي (${sniffed.label}) قد يكون تنفيذيًا أو يحتوي على تعليمات برمجية.`)
    severityFromHeuristics = severityFromHeuristics === 'high' ? 'high' : 'medium'
  }
  if (!sniffed.extensions.length && sniffed.key === 'binary') {
    reasons.push('نوع الملف الحقيقي غير معروف من توقيعه الثنائي.')
  }

  const kaspersky = await kasperskyLookup('hash', sha256)
  const sources: SourceResult[] = [kaspersky]

  let verdict = 'unknown'
  let severity: Severity = 'unknown'

  if (kaspersky.status === 'ok') {
    const zone = String(kaspersky.raw?.zone || '')
    if (zone === 'Red') {
      verdict = 'malware'
      severity = 'critical'
    } else if (zone === 'Orange') {
      verdict = 'adware_or_suspicious'
      severity = 'high'
    } else if (zone === 'Yellow') {
      verdict = 'possibly_suspicious'
      severity = 'medium'
    } else if (zone === 'Green') {
      verdict = 'clean'
      severity = 'none'
    } else {
      verdict = 'unknown'
      severity = 'unknown'
    }
  } else if (kaspersky.status === 'not_found') {
    verdict = 'no_data'
    severity = severityFromHeuristics ?? 'unknown'
  } else if (kaspersky.status === 'not_configured') {
    verdict = 'not_scanned'
    severity = severityFromHeuristics ?? 'unknown'
  } else {
    verdict = 'error'
    severity = severityFromHeuristics ?? 'unknown'
  }

  if (severityFromHeuristics && (severity === 'none' || severity === 'unknown')) {
    severity = severityFromHeuristics
    if (verdict === 'clean' && severityFromHeuristics === 'high') verdict = 'suspicious_structure'
  }

  if (kaspersky.status === 'ok') reasons.unshift(kaspersky.detail || '')
  if (kaspersky.status === 'not_found') reasons.push('لا توجد بصمة مطابقة في Kaspersky OpenTIP؛ هذا لا يعني أن الملف آمن.')
  if (kaspersky.status === 'not_configured') reasons.push('Kaspersky OpenTIP: لم يتم إعداد المفتاح على الخادم بعد، لذلك اقتصر الفحص على البصمة والتحليل البنيوي.')
  if (kaspersky.status === 'error') reasons.push(`Kaspersky OpenTIP: ${kaspersky.detail}`)
  if (verdict === 'unknown') reasons.push('البصمة ضمن المنطقة الرمادية أو غير مصنّفة؛ النتيجة غير حاسمة.')

  const recommendations: string[] = []
  if (verdict === 'malware' || severity === 'critical') {
    recommendations.push('لا تفتح الملف ولا تشغّله. احذفه من جهازك وأفرغ سلة المحذوفات.')
    recommendations.push('إن سبق أن فتحته، افصل الجهاز عن الشبكة وافحصه ببرنامج حماية محدّث.')
    recommendations.push('بلّغ الجهة التي وصل منها الملف وفريق الأمن في مؤسستك إن كان جهاز عمل.')
  } else if (['adware_or_suspicious', 'possibly_suspicious', 'suspicious_structure'].includes(verdict) || ['high', 'medium'].includes(severity)) {
    recommendations.push('تعامل مع الملف بحذر ولا تشغّله. إن كان من مصدر غير موثوق فاحذفه.')
    recommendations.push('افحص الملف بمحرك حماية محدّث قبل فتحه إن كنت بحاجة إليه فعلًا.')
  } else if (verdict === 'clean') {
    recommendations.push('لا توجد بصمة ضارة معروفة لهذا الملف، لكن ذلك لا يستبعد تهديدات جديدة أو ملفات مخصّصة.')
    recommendations.push('لا تفتح مرفقات من مرسلين مجهولين حتى لو ظهرت النتيجة سليمة.')
  } else {
    recommendations.push('النتيجة غير حاسمة. لا تشغّل الملف إذا وصل من مرسل مجهول أو ضمن رسالة غير متوقعة.')
    recommendations.push('إذا كنت بحاجة للملف فعلًا، ارفعه إلى خدمة فحص متقدمة أو افحصه بمحرك حماية محلي محدّث.')
  }

  const report: ScanReport = {
    type: 'file',
    target: safeName,
    targetDetail: `${(file.size / 1024).toFixed(1)} KB`,
    verdict,
    severity,
    source: kaspersky.status === 'ok' ? 'kaspersky' : 'local',
    sources,
    reasons: reasons.filter(Boolean),
    recommendations,
    meta: {
      fileName: safeName,
      size: file.size,
      declaredType: file.type || 'غير محدد',
      detectedType: sniffed.label,
      detectedMime: sniffed.mime,
      extension: ext || null,
      extensionMismatch,
      sha256,
      sha1,
      kasperskyZone: kaspersky.raw?.zone ?? null,
      kasperskyCategory: kaspersky.raw?.category ?? null,
      detections: kaspersky.raw?.detections ?? [],
      lastSeen: kaspersky.raw?.lastSeen ?? null,
      firstSeen: kaspersky.raw?.firstSeen ?? null,
      stored: false,
      note: 'يعتمد الفحص على بصمة SHA-256 وسمعة الملف، وليس على تحليل سلوكي أو Sandbox.',
    },
    createdAt: new Date().toISOString(),
  }

  return NextResponse.json({ report })
}
