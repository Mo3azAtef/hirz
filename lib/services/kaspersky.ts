import type { Severity, SourceResult } from '@/lib/types'

const BASE_URL = 'https://opentip.kaspersky.com/api/v1'
const TIMEOUT_MS = 15000

export type KasperskyKind = 'hash' | 'url' | 'domain' | 'ip'

export function isKasperskyConfigured() {
  return Boolean(process.env.KASPERSKY_API_KEY)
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

export async function kasperskyLookup(kind: KasperskyKind, request: string): Promise<SourceResult> {
  const apiKey = process.env.KASPERSKY_API_KEY
  if (!apiKey) {
    return {
      source: 'kaspersky',
      label: 'Kaspersky OpenTIP',
      status: 'not_configured',
      detail: 'لم يتم إعداد مفتاح Kaspersky OpenTIP على الخادم بعد.',
    }
  }

  const query = new URLSearchParams({ request }).toString()
  const url = `${BASE_URL}/search/${kind}?${query}`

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
        source: 'kaspersky',
        label: 'Kaspersky OpenTIP',
        status: 'not_found',
        verdict: 'unknown',
        detail: 'لا توجد بيانات معروفة عن هذا العنصر في Kaspersky OpenTIP.',
      }
    }
    if (response.status === 401 || response.status === 403) {
      return {
        source: 'kaspersky',
        label: 'Kaspersky OpenTIP',
        status: 'error',
        detail: 'تعذر التوثيق مع Kaspersky OpenTIP. تحقق من صلاحية المفتاح.',
      }
    }
    if (response.status === 429) {
      return {
        source: 'kaspersky',
        label: 'Kaspersky OpenTIP',
        status: 'error',
        detail: 'تجاوزت خدمة Kaspersky الحد المسموح من الطلبات. حاول لاحقًا.',
      }
    }
    if (response.status === 400) {
      return {
        source: 'kaspersky',
        label: 'Kaspersky OpenTIP',
        status: 'error',
        detail: 'رفضت Kaspersky الطلب لعدم صحة الصيغة المدخلة.',
      }
    }
    if (!response.ok) {
      return {
        source: 'kaspersky',
        label: 'Kaspersky OpenTIP',
        status: 'error',
        detail: `استجابة غير متوقعة من Kaspersky (${response.status}).`,
      }
    }

    const data = pickObject(await response.json())
    if (!data) {
      return {
        source: 'kaspersky',
        label: 'Kaspersky OpenTIP',
        status: 'error',
        detail: 'تعذر قراءة استجابة Kaspersky.',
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
      source: 'kaspersky',
      label: 'Kaspersky OpenTIP',
      status: 'ok',
      verdict: zone.verdict,
      detail:
        zone.verdict === 'unknown'
          ? 'لم تُصنّف Kaspersky هذا العنصر ضمن منطقة معروفة؛ النتيجة غير حاسمة.'
          : `صنّفت Kaspersky العنصر ضمن المنطقة ${zone.zone}.`,
      raw,
    }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    return {
      source: 'kaspersky',
      label: 'Kaspersky OpenTIP',
      status: 'error',
      detail: timedOut
        ? 'انتهت مهلة الاتصال بـ Kaspersky. قد تكون الخدمة بطيئة أو غير متاحة.'
        : 'تعذر الاتصال بخدمة Kaspersky OpenTIP.',
    }
  }
}
