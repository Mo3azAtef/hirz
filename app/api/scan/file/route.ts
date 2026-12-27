import { createHash } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { kasperskyScanFile } from '@/lib/services/kaspersky'
import { extensionOf, sniffFileType } from '@/lib/services/file-type'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import type { ScanReport, Severity, SourceResult } from '@/lib/types'

export const runtime = 'nodejs'
export const maxDuration = 120

const MAX_BYTES = 4 * 1024 * 1024 // 4 MB — stays under Vercel's request body limit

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
    return NextResponse.json({ error: 'حجم الملف يتجاوز الحد المسموح (4 ميجابايت).' }, { status: 413 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  // The first 64KB is used for magic-byte detection; the full buffer is uploaded to Kaspersky for scanning and never stored.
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

  const { result: kaspersky, scanState } = await kasperskyScanFile(buffer, safeName, sha256)
  const sources: SourceResult[] = [kaspersky]
  const detectionsInfo = Array.isArray(kaspersky.raw?.detectionsInfo) ? kaspersky.raw.detectionsInfo : []

  let verdict = 'unknown'
  let severity: Severity = 'unknown'

  if (kaspersky.status === 'ok') {
    const zone = String(kaspersky.raw?.zone || '')
    const fileStatus = String(kaspersky.raw?.fileStatus || '')
    if (zone === 'Red' || fileStatus === 'Malware') {
      verdict = 'malware'
      severity = 'critical'
    } else if (zone === 'Orange' || fileStatus === 'Adware and other') {
      verdict = 'adware_or_suspicious'
      severity = 'high'
    } else if (zone === 'Yellow') {
      verdict = 'possibly_suspicious'
      severity = 'medium'
    } else if (zone === 'Green' || fileStatus === 'Clean' || fileStatus === 'No threats detected') {
      verdict = 'clean'
      severity = 'none'
    } else if (scanState === 'in_progress') {
      verdict = 'scan_in_progress'
      severity = 'unknown'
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
  if (kaspersky.status === 'not_found') reasons.push('لم تُرجع Kaspersky نتيجة لهذا الملف؛ هذا لا يعني أنه آمن.')
  if (kaspersky.status === 'not_configured') reasons.push('Kaspersky OpenTIP: لم يتم إعداد المفتاح على الخادم بعد، لذلك اقتصر الفحص على التحليل البنيوي المحلي.')
  if (kaspersky.status === 'error') reasons.push(`Kaspersky OpenTIP: ${kaspersky.detail}`)
  if (scanState === 'in_progress' && kaspersky.status === 'ok' && verdict === 'scan_in_progress') {
    reasons.push('ما زالت Kaspersky تعالج الملف؛ يُتابع الفحص تلقائيًا حتى صدور التصنيف النهائي.')
  }
  if (detectionsInfo.length > 0) {
    const names = detectionsInfo
      .map((item) => (item && typeof item === 'object' ? (item as Record<string, unknown>).DetectionName : null))
      .filter((name): name is string => typeof name === 'string' && name.length > 0)
      .slice(0, 5)
    if (names.length > 0) reasons.push(`أسماء الكشف لدى Kaspersky: ${names.join('، ')}.`)
  }
  if (verdict === 'unknown') reasons.push('لم تصنّف Kaspersky الملف ضمن منطقة معروفة؛ النتيجة غير حاسمة.')

  const recommendations: string[] = []
  if (verdict === 'malware' || severity === 'critical') {
    recommendations.push('لا تفتح الملف ولا تشغّله. احذفه من جهازك وأفرغ سلة المحذوفات.')
    recommendations.push('إن سبق أن فتحته، افصل الجهاز عن الشبكة وافحصه ببرنامج حماية محدّث.')
    recommendations.push('بلّغ الجهة التي وصل منها الملف وفريق الأمن في مؤسستك إن كان جهاز عمل.')
  } else if (verdict === 'scan_in_progress') {
    recommendations.push('رُفع الملف كاملًا إلى Kaspersky وبدأ فحصه، والتصنيف النهائي لم يصدر بعد. لا تشغّل الملف قبل صدور نتيجة نهائية، أو افحصه ببرنامج حماية محدّث على جهازك.')
    recommendations.push('لا تشغّل الملف قبل صدور نتيجة نهائية، خصوصًا إذا وصل من مصدر مجهول.')
  } else if (['adware_or_suspicious', 'possibly_suspicious', 'suspicious_structure'].includes(verdict) || ['high', 'medium'].includes(severity)) {
    recommendations.push('تعامل مع الملف بحذر ولا تشغّله. إن كان من مصدر غير موثوق فاحذفه.')
    recommendations.push('افحص الملف بمحرك حماية محدّث قبل فتحه إن كنت بحاجة إليه فعلًا.')
  } else if (verdict === 'clean') {
    recommendations.push('فحصت Kaspersky الملف كاملًا ولم تجد تهديدات معروفة، لكن ذلك لا يستبعد تهديدات جديدة أو ملفات مخصّصة.')
    recommendations.push('لا تفتح مرفقات من مرسلين مجهولين حتى لو ظهرت النتيجة سليمة.')
  } else {
    recommendations.push('هذا فحص أولي غير مكتمل: عدم ظهور تهديدات حتى الآن لا يعني أن الملف آمن. لا تشغّله إذا وصل من مرسل مجهول أو ضمن رسالة غير متوقعة.')
    recommendations.push('للتأكد أكثر، افحص الملف ببرنامج حماية محدّث على جهازك قبل فتحه.')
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
      kasperskyCategory: kaspersky.raw?.fileStatus ?? kaspersky.raw?.category ?? null,
      kasperskyFileStatus: kaspersky.raw?.fileStatus ?? null,
      kasperskyScanState: kaspersky.status === 'ok' ? scanState : null,
      detections: kaspersky.raw?.detections ?? [],
      detectionsInfo,
      lastSeen: kaspersky.raw?.lastSeen ?? null,
      firstSeen: kaspersky.raw?.firstSeen ?? null,
      signer: kaspersky.raw?.signer ?? null,
      packer: kaspersky.raw?.packer ?? null,
      stored: false,
      note: 'يُرفع الملف كاملًا إلى Kaspersky OpenTIP لفحصه، ولا يُخزَّن على خادم حِرْز. الفحص آلي وقد يتأخر ظهور التصنيف النهائي للملفات الجديدة.',
    },
    createdAt: new Date().toISOString(),
  }

  return NextResponse.json({ report })
}
