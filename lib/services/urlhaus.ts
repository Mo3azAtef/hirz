import type { Severity, SourceResult } from '@/lib/types'

const ENDPOINT = 'https://urlhaus-api.abuse.ch/v1/url/'
const TIMEOUT_MS = 12000

function urlhausKeys() {
  return [process.env.URLHAUS_AUTH_KEY, process.env.URLHAUS_AUTH_KEY_2].filter(
    (key, index, list): key is string => Boolean(key) && list.indexOf(key) === index,
  )
}

export function isUrlhausConfigured() {
  return urlhausKeys().length > 0
}

function mapThreat(threat: unknown): { verdict: string; severity: Severity } {
  const value = typeof threat === 'string' ? threat.toLowerCase() : ''
  if (value.includes('malware')) return { verdict: 'malware_distribution', severity: 'critical' }
  if (value.includes('phishing')) return { verdict: 'phishing', severity: 'critical' }
  if (value.includes('botnet')) return { verdict: 'botnet_command', severity: 'critical' }
  if (value) return { verdict: value.replace(/_/g, ' '), severity: 'high' }
  return { verdict: 'listed', severity: 'high' }
}

const base = { source: 'urlhaus', label: 'URLhaus (abuse.ch)' } as const

async function lookupWithKey(authKey: string, url: string): Promise<{ result: SourceResult; tryNextKey: boolean }> {
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Auth-Key': authKey,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ url }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })

    if (response.status === 401 || response.status === 403) {
      return {
        result: { ...base, status: 'error', detail: 'تعذر التوثيق مع URLhaus. تحقق من صلاحية المفتاح.' },
        tryNextKey: true,
      }
    }
    if (response.status === 429) {
      return {
        result: { ...base, status: 'error', detail: 'تجاوزت خدمة URLhaus حد الطلبات المسموح. حاول لاحقًا.' },
        tryNextKey: true,
      }
    }
    if (!response.ok) {
      return {
        result: { ...base, status: 'error', detail: `استجابة غير متوقعة من URLhaus (${response.status}).` },
        tryNextKey: response.status >= 500,
      }
    }

    const data = (await response.json()) as Record<string, unknown>
    const status = typeof data.query_status === 'string' ? data.query_status : ''

    if (status === 'no_results') {
      return {
        result: {
          ...base,
          status: 'not_found',
          verdict: 'unknown',
          detail: 'الرابط غير مدرج في قاعدة URLhaus. عدم الإدراج لا يعني أن الرابط آمن.',
        },
        tryNextKey: false,
      }
    }
    if (status === 'invalid_auth') {
      return {
        result: { ...base, status: 'error', detail: 'مفتاح URLhaus غير صالح.' },
        tryNextKey: true,
      }
    }
    if (status !== 'ok') {
      return {
        result: { ...base, status: 'error', detail: 'لم تُرجع URLhaus نتيجة صالحة لهذا الرابط.' },
        tryNextKey: false,
      }
    }

    const mapped = mapThreat(data.threat)
    const tags = Array.isArray(data.tags) ? (data.tags as unknown[]).slice(0, 10) : []
    const raw: Record<string, unknown> = {
      url_status: data.url_status ?? null,
      threat: data.threat ?? null,
      tags,
      date_added: data.date_added ?? null,
      urlhaus_reference: data.urlhaus_link ?? data.urlhaus_reference ?? null,
      reporter: data.reporter ?? null,
      blacklists: data.blacklists ?? null,
    }

    return {
      result: {
        ...base,
        status: 'ok',
        verdict: mapped.verdict,
        detail: `أدرجت URLhaus الرابط كتهديد من نوع: ${String(data.threat ?? 'غير محدد')}.`,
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
        detail: timedOut ? 'انتهت مهلة الاتصال بـ URLhaus.' : 'تعذر الاتصال بخدمة URLhaus.',
      },
      tryNextKey: false,
    }
  }
}

export async function urlhausLookup(url: string): Promise<SourceResult> {
  const keys = urlhausKeys()
  if (keys.length === 0) {
    return {
      source: 'urlhaus',
      label: 'URLhaus (abuse.ch)',
      status: 'not_configured',
      detail: 'لم يتم إعداد مفتاح URLhaus على الخادم بعد.',
    }
  }

  let lastResult: SourceResult | null = null
  for (const key of keys) {
    const { result, tryNextKey } = await lookupWithKey(key, url)
    if (!tryNextKey) return result
    lastResult = result
  }
  return lastResult!
}
