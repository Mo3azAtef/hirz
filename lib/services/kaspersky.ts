import type { Severity, SourceResult } from '@/lib/types'

const BASE_URL = 'https://opentip.kaspersky.com/api/v1'
const TIMEOUT_MS = 15000

export type KasperskyKind = 'hash' | 'url' | 'domain' | 'ip'

function kasperskyKeys() {
  return [process.env.KASPERSKY_API_KEY, process.env.KASPERSKY_API_KEY_2].filter(
    (key, index, list): key is string => Boolean(key) && list.indexOf(key) === index,
  )
}

export function isKasperskyConfigured() {
  return kasperskyKeys().length > 0
}

interface ZoneInfo {
  verdict: string
  severity: Severity
  zone: string | null
}

/** Maps a Kaspersky OpenTIP `Zone` value to a verdict without overstating safety. */
function interpretZone(zone: unknown): ZoneInfo {
  const value = typeof zone === 'string' ? zone.trim().toLowerCase() : ''
  switch (value) {
    case 'red':
      return { verdict: 'malicious', severity: 'critical', zone: 'Red' }
    case 'orange':
      return { verdict: 'suspicious', severity: 'high', zone: 'Orange' }
    case 'yellow':
      return { verdict: 'possibly_suspicious', severity: 'medium', zone: 'Yellow' }
    case 'green':
      return { verdict: 'clean', severity: 'none', zone: 'Green' }
    case 'grey':
    case 'gray':
      return { verdict: 'unknown', severity: 'unknown', zone: 'Grey' }
    default:
      return { verdict: 'unknown', severity: 'unknown', zone: null }
  }
}

function pickObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

const RETRYABLE_STATUSES = new Set([401, 403, 429])

async function lookupWithKey(
  apiKey: string,
  kind: KasperskyKind,
  request: string,
): Promise<{ result: SourceResult; tryNextKey: boolean }> {
  const query = new URLSearchParams({ request }).toString()
  const url = `${BASE_URL}/search/${kind}?${query}`
  const base = { source: 'kaspersky', label: 'Kaspersky OpenTIP' } as const

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'x-api-key': apiKey,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })

    if (response.status === 404) {
      return {
        result: {
          ...base,
          status: 'not_found',
          verdict: 'unknown',
          detail: 'لا توجد بيانات معروفة عن هذا العنصر في Kaspersky OpenTIP.',
        },
        tryNextKey: false,
      }
    }
    if (response.status === 401 || response.status === 403) {
      return {
        result: { ...base, status: 'error', detail: 'تعذر التوثيق مع Kaspersky OpenTIP. تحقق من صلاحية المفتاح.' },
        tryNextKey: true,
      }
    }
    if (response.status === 429) {
      return {
        result: { ...base, status: 'error', detail: 'تجاوزت خدمة Kaspersky الحد المسموح من الطلبات. حاول لاحقًا.' },
        tryNextKey: true,
      }
    }
    if (response.status === 400) {
      return {
        result: { ...base, status: 'error', detail: 'رفضت Kaspersky الطلب لعدم صحة الصيغة المدخلة.' },
        tryNextKey: false,
      }
    }
    if (!response.ok) {
      return {
        result: { ...base, status: 'error', detail: `استجابة غير متوقعة من Kaspersky (${response.status}).` },
        tryNextKey: response.status >= 500,
      }
    }

    const data = pickObject(await response.json())
    if (!data) {
      return {
        result: { ...base, status: 'error', detail: 'تعذر قراءة استجابة Kaspersky.' },
        tryNextKey: false,
      }
    }

    const info =
      pickObject(data.FileGeneralInfo) ||
      pickObject(data.UrlGeneralInfo) ||
      pickObject(data.DomainGeneralInfo) ||
      pickObject(data.IpGeneralInfo) ||
      pickObject(data.GeneralInfo)

    const zone = interpretZone(data.Zone)
    const category = typeof data.Category === 'string' ? data.Category : Array.isArray(data.Category) ? data.Category.join(', ') : null
    const detections = Array.isArray(data.FileDetections) ? data.FileDetections.slice(0, 15) : []
    const statistics = pickObject(data.Statistics) || pickObject(data.FileStatistics)

    const raw: Record<string, unknown> = {
      zone: zone.zone,
      category,
      detections,
      statistics,
      info,
      lastSeen: data.LastSeen ?? info?.LastSeen ?? null,
      firstSeen: data.FirstSeen ?? info?.FirstSeen ?? null,
    }

    return {
      result: {
        ...base,
        status: 'ok',
        verdict: zone.verdict,
        detail:
          zone.verdict === 'unknown'
            ? 'لم تُصنّف Kaspersky هذا العنصر ضمن منطقة معروفة؛ النتيجة غير حاسمة.'
            : `صنّفت Kaspersky العنصر ضمن المنطقة ${zone.zone}.`,
        raw,
      },
      tryNextKey: false,
    }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    return {
      result: {
        ...base,
        status: 'error',
        detail: timedOut
          ? 'انتهت مهلة الاتصال بـ Kaspersky. قد تكون الخدمة بطيئة أو غير متاحة.'
          : 'تعذر الاتصال بخدمة Kaspersky OpenTIP.',
      },
      tryNextKey: false,
    }
  }
}

const SCAN_TIMEOUT_MS = 30000
const RESULT_TIMEOUT_MS = 8000
const POLL_FIRST_INTERVAL_MS = 4000
const POLL_MAX_INTERVAL_MS = 10000
// OpenTIP can take minutes to classify a brand-new file, so keep polling for up to ~105s inside the 120s route limit.
const FILE_SCAN_BUDGET_MS = 105000

export type KasperskyScanState = 'complete' | 'in_progress' | 'not_started' | 'unknown'

export interface KasperskyFileScan {
  result: SourceResult
  scanState: KasperskyScanState
}

function scanStateFrom(value: unknown): KasperskyScanState {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase().replace(/[_-]+/g, ' ') : ''
  if (normalized === 'complete') return 'complete'
  if (normalized === 'in progress') return 'in_progress'
  if (normalized === 'not started') return 'not_started'
  return 'unknown'
}

type HashReport =
  | { state: 'found'; data: Record<string, unknown> }
  | { state: 'not_found' }
  | { state: 'error'; result: SourceResult; tryNextKey: boolean }

async function fetchHashReport(apiKey: string, sha256: string, timeoutMs = RESULT_TIMEOUT_MS): Promise<HashReport> {
  const base = { source: 'kaspersky', label: 'Kaspersky OpenTIP' } as const
  try {
    const response = await fetch(`${BASE_URL}/search/hash?${new URLSearchParams({ request: sha256 }).toString()}`, {
      headers: { 'x-api-key': apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    })

    if (response.status === 404) return { state: 'not_found' }
    if (response.status === 401 || response.status === 403) {
      return {
        state: 'error',
        result: { ...base, status: 'error', detail: 'تعذر التوثيق مع Kaspersky OpenTIP. تحقق من صلاحية المفتاح.' },
        tryNextKey: true,
      }
    }
    if (response.status === 429) {
      return {
        state: 'error',
        result: { ...base, status: 'error', detail: 'تجاوزت خدمة Kaspersky الحد المسموح من الطلبات. حاول لاحقًا.' },
        tryNextKey: true,
      }
    }
    if (!response.ok) {
      return {
        state: 'error',
        result: { ...base, status: 'error', detail: `استجابة غير متوقعة من Kaspersky (${response.status}).` },
        tryNextKey: response.status >= 500,
      }
    }

    const data = pickObject(await response.json().catch(() => null))
    if (!data) {
      return {
        state: 'error',
        result: { ...base, status: 'error', detail: 'تعذر قراءة استجابة Kaspersky.' },
        tryNextKey: false,
      }
    }
    return { state: 'found', data }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    return {
      state: 'error',
      result: {
        ...base,
        status: 'error',
        detail: timedOut
          ? 'انتهت مهلة الاتصال بـ Kaspersky. قد تكون الخدمة بطيئة أو غير متاحة.'
          : 'تعذر الاتصال بخدمة Kaspersky OpenTIP.',
      },
      tryNextKey: false,
    }
  }
}

async function requestFileResult(
  apiKey: string,
  sha256: string,
  timeoutMs = RESULT_TIMEOUT_MS,
): Promise<Record<string, unknown> | null> {
  try {
    const response = await fetch(`${BASE_URL}/getresult/file?${new URLSearchParams({ request: sha256 }).toString()}`, {
      method: 'POST',
      headers: { 'x-api-key': apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    })
    if (!response.ok) return null
    return pickObject(await response.json().catch(() => null))
  } catch {
    return null
  }
}

const DECISIVE_ZONES = new Set(['red', 'orange', 'yellow', 'green'])
const DECISIVE_FILE_STATUSES = new Set(['malware', 'adware and other', 'clean', 'no threats detected'])

/** True when OpenTIP returned a final classification instead of a pending grey result. */
function isDecisiveClassification(data: Record<string, unknown>) {
  const zone = typeof data.Zone === 'string' ? data.Zone.trim().toLowerCase() : ''
  const info = pickObject(data.FileGeneralInfo)
  const fileStatus = typeof info?.FileStatus === 'string' ? info.FileStatus.trim().toLowerCase() : ''
  return DECISIVE_ZONES.has(zone) || DECISIVE_FILE_STATUSES.has(fileStatus)
}

function interpretFileReport(data: Record<string, unknown>, scanState: KasperskyScanState): SourceResult {
  const base = { source: 'kaspersky', label: 'Kaspersky OpenTIP' } as const
  const info = pickObject(data.FileGeneralInfo)
  const zone = interpretZone(data.Zone)
  const fileStatus = typeof info?.FileStatus === 'string' ? info.FileStatus : null
  const detectionsInfo = Array.isArray(data.DetectionsInfo) ? data.DetectionsInfo.slice(0, 15) : []
  const detections = Array.isArray(data.Detections) ? data.Detections.slice(0, 25) : []
  const dynamicDetections = Array.isArray(data.DynamicDetections) ? data.DynamicDetections.slice(0, 15) : []

  let verdict = zone.verdict
  let severity = zone.severity
  const status = (fileStatus || '').trim().toLowerCase()
  if (status === 'malware') {
    verdict = 'malicious'
    severity = 'critical'
  } else if (status === 'adware and other') {
    verdict = 'suspicious'
    severity = 'high'
  } else if (status === 'clean' || status === 'no threats detected') {
    verdict = 'clean'
    severity = 'none'
  } else if (status === 'not categorized' && verdict !== 'malicious' && verdict !== 'suspicious') {
    verdict = 'unknown'
    severity = 'unknown'
  }

  let detail: string
  if (scanState === 'in_progress' && verdict === 'unknown') {
    detail = 'تم رفع الملف إلى Kaspersky وبدأ فحصه، لكن النتيجة النهائية لم تكتمل بعد.'
  } else if (verdict === 'malicious') {
    detail = `فحصت Kaspersky الملف وصنّفته كبرمجية خبيثة${fileStatus ? ` (${fileStatus})` : ''}.`
  } else if (verdict === 'suspicious') {
    detail = `فحصت Kaspersky الملف وصنّفته ضمن البرمجيات الإعلانية أو المشبوهة${fileStatus ? ` (${fileStatus})` : ''}.`
  } else if (verdict === 'clean') {
    detail = `فحصت Kaspersky الملف كاملًا ولم تجد تهديدات معروفة${fileStatus ? ` (${fileStatus})` : ''}.`
  } else if (verdict === 'possibly_suspicious') {
    detail = 'فحصت Kaspersky الملف وصنّفته ضمن منطقة تحذيرية؛ راجع التفاصيل قبل فتحه.'
  } else {
    detail = 'رفعت Kaspersky الملف وفحصته، لكن لا توجد بيانات كافية لتصنيفه؛ النتيجة غير حاسمة.'
  }

  const raw: Record<string, unknown> = {
    zone: zone.zone,
    fileStatus,
    scanState,
    detectionsInfo,
    detections,
    dynamicDetections,
    info,
    lastSeen: data.LastSeen ?? info?.LastSeen ?? null,
    firstSeen: data.FirstSeen ?? info?.FirstSeen ?? null,
    signer: info?.Signer ?? null,
    packer: info?.Packer ?? null,
    hitsCount: info?.HitsCount ?? null,
  }

  return { ...base, status: 'ok', verdict, detail, raw }
}

function remainingMs(deadline: number) {
  return Math.max(0, deadline - Date.now())
}

function resultTimeoutFor(deadline: number) {
  return Math.min(RESULT_TIMEOUT_MS, Math.max(2000, remainingMs(deadline)))
}

/** Polls getresult/file until OpenTIP finishes analysing the file or the scan budget runs out. */
async function pollFileResult(apiKey: string, sha256: string, deadline: number) {
  let report: Record<string, unknown> | null = null
  let scanState: KasperskyScanState = 'unknown'
  let interval = POLL_FIRST_INTERVAL_MS

  for (;;) {
    if (remainingMs(deadline) <= 0) break
    const candidate = await requestFileResult(apiKey, sha256, resultTimeoutFor(deadline))
    if (candidate) {
      report = candidate
      scanState = scanStateFrom(candidate.Status)
      if (isDecisiveClassification(candidate) || scanState !== 'in_progress') break
    }
    if (remainingMs(deadline) - interval <= 0) break
    await new Promise((resolve) => setTimeout(resolve, interval))
    interval = Math.min(POLL_MAX_INTERVAL_MS, Math.round(interval * 1.35))
  }

  return { report, scanState }
}

async function scanFileWithKey(
  apiKey: string,
  buffer: Buffer,
  filename: string,
  sha256: string,
  deadline: number,
): Promise<{ result: SourceResult; scanState: KasperskyScanState; tryNextKey: boolean }> {
  const base = { source: 'kaspersky', label: 'Kaspersky OpenTIP' } as const

  // OpenTIP already knows most hashes it has seen. The lookup takes ~1s while an upload takes ~16s.
  const known = await fetchHashReport(apiKey, sha256, resultTimeoutFor(deadline))
  if (known.state === 'error') {
    return { result: known.result, scanState: 'unknown', tryNextKey: known.tryNextKey }
  }
  if (known.state === 'found') {
    if (isDecisiveClassification(known.data)) {
      return { result: interpretFileReport(known.data, 'complete'), scanState: 'complete', tryNextKey: false }
    }
    // Already submitted earlier and still grey: follow its scan status instead of re-uploading the same bytes.
    const polled = await pollFileResult(apiKey, sha256, deadline)
    if (polled.report) {
      const decisive = isDecisiveClassification(polled.report)
      const state: KasperskyScanState = decisive ? 'complete' : polled.scanState
      if (decisive || state === 'complete' || state === 'in_progress') {
        return {
          result: interpretFileReport({ ...known.data, ...polled.report }, state),
          scanState: state,
          tryNextKey: false,
        }
      }
    }
  }

  const uploadUrl = `${BASE_URL}/scan/file?${new URLSearchParams({ filename }).toString()}`

  try {
    // Leave the rest of the budget for result polling instead of spending it all on the upload.
    const uploadTimeout = Math.min(SCAN_TIMEOUT_MS, Math.max(8000, remainingMs(deadline) - 15000))
    const uploadResponse = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/octet-stream',
        Accept: 'application/json',
      },
      body: new Uint8Array(buffer),
      signal: AbortSignal.timeout(uploadTimeout),
      cache: 'no-store',
    })

    if (uploadResponse.status === 401 || uploadResponse.status === 403) {
      return {
        result: { ...base, status: 'error', detail: 'تعذر التوثيق مع Kaspersky OpenTIP. تحقق من صلاحية المفتاح.' },
        scanState: 'unknown',
        tryNextKey: true,
      }
    }
    if (uploadResponse.status === 429) {
      return {
        result: { ...base, status: 'error', detail: 'تجاوزت خدمة Kaspersky الحد المسموح من الطلبات. حاول لاحقًا.' },
        scanState: 'unknown',
        tryNextKey: true,
      }
    }
    if (uploadResponse.status === 413) {
      return {
        result: { ...base, status: 'error', detail: 'حجم الملف يتجاوز الحد الذي تقبله Kaspersky لرفع الملفات.' },
        scanState: 'unknown',
        tryNextKey: false,
      }
    }
    if (uploadResponse.status === 400) {
      return {
        result: { ...base, status: 'error', detail: 'رفضت Kaspersky الملف؛ قد يكون نوعه أو صيغته غير مدعومة للفحص.' },
        scanState: 'unknown',
        tryNextKey: false,
      }
    }
    if (!uploadResponse.ok) {
      return {
        result: { ...base, status: 'error', detail: `استجابة غير متوقعة من Kaspersky (${uploadResponse.status}).` },
        scanState: 'unknown',
        tryNextKey: uploadResponse.status >= 500,
      }
    }

    const uploaded = pickObject(await uploadResponse.json().catch(() => null))
    if (!uploaded) {
      return {
        result: { ...base, status: 'error', detail: 'تعذر قراءة استجابة Kaspersky.' },
        scanState: 'unknown',
        tryNextKey: false,
      }
    }

    const uploadInfo = pickObject(uploaded.FileGeneralInfo)
    const uploadedState = scanStateFrom(uploaded.Status)
    const hash = typeof uploadInfo?.Sha256 === 'string' && uploadInfo.Sha256 ? uploadInfo.Sha256 : sha256
    let scanState = uploadedState

    const uploadIsDecisive = isDecisiveClassification(uploaded)

    // The upload response can be preliminary; ask getresult/file for the full report and keep polling while Kaspersky works.
    let report: Record<string, unknown> | null = null
    if (uploadIsDecisive) {
      // If Kaspersky already classified the file, one report call is enough; further polling only adds analysis details.
      report = await requestFileResult(apiKey, hash, resultTimeoutFor(deadline))
    } else if (scanState !== 'complete') {
      const polled = await pollFileResult(apiKey, hash, deadline)
      report = polled.report
      if (report) scanState = polled.scanState
    }

    const reportInfo = report ? pickObject(report.FileGeneralInfo) : null
    let finalData: Record<string, unknown>
    if (uploadIsDecisive) {
      // The upload already carries a final classification; keep it and only borrow detection details from the report.
      scanState = 'complete'
      finalData = {
        ...(report || {}),
        ...uploaded,
        DetectionsInfo: uploaded.DetectionsInfo ?? report?.DetectionsInfo,
        Detections: uploaded.Detections ?? report?.Detections,
        DynamicDetections: uploaded.DynamicDetections ?? report?.DynamicDetections,
        FileGeneralInfo: { ...(reportInfo || {}), ...(uploadInfo || {}) },
      }
    } else {
      const reportIsUseful = Boolean(
        report && (scanState === 'complete' || scanState === 'in_progress' || report.FileGeneralInfo || report.Zone),
      )
      const merged: Record<string, unknown> = {
        ...uploaded,
        ...(reportIsUseful ? report : {}),
        FileGeneralInfo: { ...(uploadInfo || {}), ...(reportInfo || {}) },
      }
      finalData = uploadedState === 'complete' ? uploaded : merged
    }

    return { result: interpretFileReport(finalData, scanState), scanState, tryNextKey: false }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    return {
      result: {
        ...base,
        status: 'error',
        detail: timedOut
          ? 'انتهت مهلة رفع الملف أو قراءة نتيجته من Kaspersky. قد يكون الملف كبيرًا أو الخدمة بطيئة.'
          : 'تعذر الاتصال بخدمة Kaspersky OpenTIP.',
      },
      scanState: 'unknown',
      tryNextKey: false,
    }
  }
}

export async function kasperskyScanFile(buffer: Buffer, filename: string, sha256: string): Promise<KasperskyFileScan> {
  const keys = kasperskyKeys()
  if (keys.length === 0) {
    return {
      result: {
        source: 'kaspersky',
        label: 'Kaspersky OpenTIP',
        status: 'not_configured',
        detail: 'لم يتم إعداد مفتاح Kaspersky OpenTIP على الخادم بعد، لذلك لم يُرفع الملف للفحص.',
      },
      scanState: 'unknown',
    }
  }

  let last: KasperskyFileScan | null = null
  const deadline = Date.now() + FILE_SCAN_BUDGET_MS
  for (const key of keys) {
    if (last && remainingMs(deadline) < 10000) return last
    const attempt = await scanFileWithKey(key, buffer, filename, sha256, deadline)
    last = { result: attempt.result, scanState: attempt.scanState }
    if (!attempt.tryNextKey) return last
  }
  return last!
}

export async function kasperskyLookup(kind: KasperskyKind, request: string): Promise<SourceResult> {
  const keys = kasperskyKeys()
  if (keys.length === 0) {
    return {
      source: 'kaspersky',
      label: 'Kaspersky OpenTIP',
      status: 'not_configured',
      detail: 'لم يتم إعداد مفتاح Kaspersky OpenTIP على الخادم بعد.',
    }
  }

  let lastResult: SourceResult | null = null
  for (const key of keys) {
    const { result, tryNextKey } = await lookupWithKey(key, kind, request)
    if (!tryNextKey) return result
    lastResult = result
  }
  return lastResult!
}
