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
