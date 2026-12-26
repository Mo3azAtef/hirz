import { generateText } from 'ai'

export interface AiSource {
  title: string
  url: string
}

export interface AiSuccess {
  ok: true
  text: string
  provider: 'openrouter' | 'gateway'
  model: string
  sources: AiSource[]
}

export interface AiFailure {
  ok: false
  code: 'not_configured' | 'auth' | 'quota' | 'rate_limit' | 'timeout' | 'error'
  message: string
  provider: 'openrouter' | 'gateway' | null
}

export type AiResult = AiSuccess | AiFailure

interface ChatOptions {
  system: string
  prompt: string
  maxTokens?: number
  temperature?: number
  timeoutMs?: number
}

const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions'
const DEFAULT_QWEN_MODEL = 'qwen/qwen3-32b'

// OpenRouter retired the free slug and serves the same Qwen model under the paid slug only.
const RETIRED_MODEL_SLUGS: Record<string, string> = {
  'qwen/qwen3-32b:free': 'qwen/qwen3-32b',
}

// Newest key first so the fresh key serves requests; older keys are only tried after it fails.
function openRouterKeys() {
  return [process.env.OPENROUTER_API_KEY_3, process.env.OPENROUTER_API_KEY_2, process.env.OPENROUTER_API_KEY].filter(
    (key, index, list): key is string => Boolean(key) && list.indexOf(key) === index,
  )
}

function openRouterModel() {
  const configured = process.env.OPENROUTER_MODEL || process.env.OPENROUTER_MODEL_2 || DEFAULT_QWEN_MODEL
  return RETIRED_MODEL_SLUGS[configured] ?? configured
}

function configuredOpenRouter() {
  return openRouterKeys().length > 0
}

export function aiStatus() {
  if (configuredOpenRouter()) {
    return {
      configured: true as const,
      provider: 'openrouter' as const,
      model: openRouterModel(),
    }
  }
  return {
    configured: true as const,
    provider: 'gateway' as const,
    model: process.env.AI_GATEWAY_MODEL || 'alibaba/qwen3.8-flash',
  }
}

function collectOpenRouterSources(message: Record<string, unknown>): AiSource[] {
  const sources: AiSource[] = []
  const annotations = Array.isArray(message.annotations) ? message.annotations : []
  for (const raw of annotations) {
    const annotation = raw as Record<string, unknown>
    const citation =
      (annotation.url_citation as Record<string, unknown> | undefined) ||
      (annotation.urlCitation as Record<string, unknown> | undefined)
    if (citation && typeof citation.url === 'string') {
      sources.push({
        url: citation.url,
        title: typeof citation.title === 'string' && citation.title ? citation.title : citation.url,
      })
    }
  }
  return Array.from(new Map(sources.map((item) => [item.url, item])).values()).slice(0, 12)
}

async function requestOpenRouter(
  apiKey: string,
  model: string,
  options: ChatOptions,
  attemptTimeoutMs: number,
): Promise<AiResult> {
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: 'system', content: options.system },
      { role: 'user', content: options.prompt },
    ],
    max_tokens: options.maxTokens ?? 1200,
    temperature: options.temperature ?? 0.2,
    // Reasoning-capable models otherwise burn the whole token budget on hidden reasoning and return empty content.
    reasoning: { enabled: false },
  }

  try {
    const response = await fetch(OPENROUTER_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'https://hirz.app',
        'X-Title': 'HIRZ',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(attemptTimeoutMs),
    })

    if (response.status === 401) {
      return { ok: false, code: 'auth', message: 'مفتاح OpenRouter غير صالح أو منتهي الصلاحية.', provider: 'openrouter' }
    }
    if (response.status === 402 || response.status === 403) {
      return { ok: false, code: 'quota', message: 'انتهى رصيد OpenRouter المتاح للمنصة.', provider: 'openrouter' }
    }
    if (response.status === 429) {
      const errorBody = (await response.json().catch(() => null)) as {
        error?: { message?: string; metadata?: { limit_source?: string } }
      } | null
      const detail = `${errorBody?.error?.message || ''} ${errorBody?.error?.metadata?.limit_source || ''}`
      if (/per-day|daily/i.test(detail)) {
        return {
          ok: false,
          code: 'quota',
          message: 'انتهت حصة الطلبات المجانية اليومية لمزوّد الذكاء الاصطناعي. حاول غدًا.',
          provider: 'openrouter',
        }
      }
      return { ok: false, code: 'rate_limit', message: 'مزوّد الذكاء الاصطناعي مشغول حاليًا. حاول بعد قليل.', provider: 'openrouter' }
    }
    if (!response.ok) {
      return { ok: false, code: 'error', message: 'تعذر الحصول على إجابة من مزوّد الذكاء الاصطناعي.', provider: 'openrouter' }
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: Record<string, unknown> }>
      error?: { message?: string }
    }
    if (data.error) {
      const errorMessage = String(data.error.message || '')
      if (/credit|balance|quota|key limit/i.test(errorMessage)) {
        return { ok: false, code: 'quota', message: 'انتهى رصيد OpenRouter المتاح للمنصة.', provider: 'openrouter' }
      }
      return { ok: false, code: 'error', message: 'تعذر الحصول على إجابة من مزوّد الذكاء الاصطناعي.', provider: 'openrouter' }
    }

    const message = data.choices?.[0]?.message
    const text = typeof message?.content === 'string' ? message.content.trim() : ''
    if (!text) {
      return { ok: false, code: 'error', message: 'لم يُرجع مزوّد الذكاء الاصطناعي إجابة صالحة.', provider: 'openrouter' }
    }
    return {
      ok: true,
      text,
      provider: 'openrouter',
      model,
      sources: collectOpenRouterSources(message || {}),
    }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    if (timedOut) {
      return { ok: false, code: 'timeout', message: 'استغرق الطلب وقتًا أطول من المتوقع. حاول مرة أخرى.', provider: 'openrouter' }
    }
    return { ok: false, code: 'error', message: 'تعذر الاتصال بمزود الذكاء الاصطناعي.', provider: 'openrouter' }
  }
}

async function callOpenRouter(options: ChatOptions): Promise<AiResult> {
  const keys = openRouterKeys()
  const model = openRouterModel()
  const deadline = Date.now() + (options.timeoutMs ?? 60000)
  let lastFailure: AiFailure = {
    ok: false,
    code: 'error',
    message: 'تعذر إكمال الطلب من مزود الذكاء الاصطناعي.',
    provider: 'openrouter',
  }

  for (const apiKey of keys) {
    const remaining = deadline - Date.now()
    if (remaining < 6000) break
    const attemptTimeoutMs = Math.max(8000, remaining - 1500)
    const result = await requestOpenRouter(apiKey, model, options, attemptTimeoutMs)
    if (result.ok) return result
    lastFailure = result
    // Network errors and timeouts will repeat on every key, so only bad keys and exhausted quotas move on.
    if (result.code === 'error' || result.code === 'timeout') break
  }
  return lastFailure
}

async function callGateway(options: ChatOptions): Promise<AiResult> {
  const model = process.env.AI_GATEWAY_MODEL || 'alibaba/qwen3.8-flash'

  try {
    const result = await generateText({
      model,
      system: options.system,
      prompt: options.prompt,
      maxOutputTokens: options.maxTokens ?? 1200,
      temperature: options.temperature ?? 0.2,
      abortSignal: AbortSignal.timeout(options.timeoutMs ?? 60000),
    } as Parameters<typeof generateText>[0])

    const text = (result.text || '').trim()
    if (!text) {
      return { ok: false, code: 'error', message: 'لم يُرجع مزود الذكاء الاصطناعي إجابة صالحة.', provider: 'gateway' }
    }

    const rawSources = (result as unknown as { sources?: unknown }).sources
    const sources: AiSource[] = []
    if (Array.isArray(rawSources)) {
      for (const item of rawSources) {
        const source = item as Record<string, unknown>
        const url = typeof source.url === 'string' ? source.url : undefined
        if (url) {
          sources.push({ url, title: typeof source.title === 'string' && source.title ? source.title : url })
        }
      }
    }

    return { ok: true, text, provider: 'gateway', model, sources }
  } catch (error) {
    const raw = error as { message?: string; statusCode?: number; type?: string }
    const message = String(raw?.message || '')
    if (/credit card|verification_required|customer_verification/i.test(message)) {
      return {
        ok: false,
        code: 'not_configured',
        message:
          'خدمة الذكاء الاصطناعي غير مفعّلة حاليًا: إضافة مفتاح OpenRouter على الخادم أو تفعيل رصيد Vercel AI Gateway تشغّل هذه الميزة.',
        provider: 'gateway',
      }
    }
    if (/rate|429/i.test(message) || raw?.statusCode === 429) {
      return { ok: false, code: 'rate_limit', message: 'تجاوزت الخدمة حد الاستخدام المتاح. حاول بعد قليل.', provider: 'gateway' }
    }
    if (/timeout|aborted/i.test(message)) {
      return { ok: false, code: 'timeout', message: 'انتهت مهلة الطلب. حاول مرة أخرى.', provider: 'gateway' }
    }
    return { ok: false, code: 'error', message: 'تعذر الاتصال بمزود الذكاء الاصطناعي.', provider: 'gateway' }
  }
}

/**
 * Calls Qwen (OpenRouter when configured, otherwise Vercel AI Gateway).
 * No paid web-search tool is attached; never fabricates an answer when no provider is reachable.
 */
export async function aiChat(options: ChatOptions): Promise<AiResult> {
  if (configuredOpenRouter()) return callOpenRouter(options)
  return callGateway(options)
}

/** Extracts a JSON object from a model response that may be wrapped in fences or prose. */
export function extractJson<T>(text: string): T | null {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()
  try {
    return JSON.parse(cleaned) as T
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T
      } catch {
        return null
      }
    }
    return null
  }
}
