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
const DEFAULT_FREE_MODEL = 'prime-intellect/intellect-4:free'
// Free fallbacks tried in order when the primary model is overloaded, rate-limited, or returns nothing. All are free-tier slugs.
const DEFAULT_FALLBACK_FREE_MODELS = [
  'z-ai/glm-5.3:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'recursive/flint-v1.1:free',
]
// Time held back for each remaining model in the chain, and the smallest slice worth sending.
const FALLBACK_RESERVE_MS = 7000
const MIN_ATTEMPT_MS = 2500

// Newest key first so the fresh key serves requests; older keys are only tried after it fails.
function openRouterKeys() {
  return [process.env.OPENROUTER_API_KEY_3, process.env.OPENROUTER_API_KEY_2, process.env.OPENROUTER_API_KEY].filter(
    (key, index, list): key is string => Boolean(key) && list.indexOf(key) === index,
  )
}

/** Primary model first, then configured/fallback models, then the built-in free chain; duplicates removed. */
function openRouterModels(): string[] {
  const primary = process.env.OPENROUTER_MODEL || process.env.OPENROUTER_MODEL_2 || DEFAULT_FREE_MODEL
  const candidates = [
    primary,
    process.env.OPENROUTER_MODEL,
    process.env.OPENROUTER_MODEL_2,
    process.env.OPENROUTER_FALLBACK_MODEL,
    process.env.OPENROUTER_FALLBACK_MODEL_2,
    ...DEFAULT_FALLBACK_FREE_MODELS,
  ]
  return Array.from(new Set(candidates.filter((model): model is string => Boolean(model))))
}

function configuredOpenRouter() {
  return openRouterKeys().length > 0
}

export function aiStatus() {
  if (configuredOpenRouter()) {
    const models = openRouterModels()
    return {
      configured: true as const,
      provider: 'openrouter' as const,
      model: models[0],
      fallbackModels: models.slice(1),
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
    // The default free model requires reasoning; low effort keeps it inside small token budgets instead of returning empty content.
    reasoning: { effort: 'low' },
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
    if (response.status === 429 || response.status === 503 || response.status === 529) {
      const errorBody = (await response.json().catch(() => null)) as {
        error?: { message?: string; metadata?: { limit_source?: string; raw?: string } }
      } | null
      const detail = `${errorBody?.error?.message || ''} ${errorBody?.error?.metadata?.limit_source || ''} ${
        errorBody?.error?.metadata?.raw || ''
      }`
      if (/per-day|daily/i.test(detail)) {
        return {
          ok: false,
          code: 'quota',
          message: 'انتهت حصة الطلبات اليومية لمزوّد الذكاء الاصطناعي. حاول غدًا.',
          provider: 'openrouter',
        }
      }
      return {
        ok: false,
        code: 'rate_limit',
        message: 'جميع النماذج المجانية مشغولة حاليًا. حاول بعد قليل.',
        provider: 'openrouter',
      }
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
  const models = openRouterModels()
  const deadline = Date.now() + (options.timeoutMs ?? 60000)
  let lastFailure: AiFailure = {
    ok: false,
    code: 'error',
    message: 'تعذر إكمال الطلب من مزود الذكاء الاصطناعي.',
    provider: 'openrouter',
  }

  for (let index = 0; index < models.length; index++) {
    const model = models[index]
    const modelsLeft = models.length - index

    for (const apiKey of keys) {
      const remaining = deadline - Date.now()
      if (remaining < MIN_ATTEMPT_MS) return lastFailure
      // Reserve time for each remaining model so one slow or overloaded model cannot starve the chain.
      const leaveForLater = modelsLeft > 1 ? (modelsLeft - 1) * FALLBACK_RESERVE_MS : 500
      const attemptTimeoutMs = Math.min(remaining - 500, Math.max(FALLBACK_RESERVE_MS, remaining - leaveForLater))
      const result = await requestOpenRouter(apiKey, model, options, attemptTimeoutMs)
      if (result.ok) return result
      lastFailure = result
      // Network errors and timeouts will repeat on every key, so only bad keys and exhausted quotas move on.
      if (result.code === 'error' || result.code === 'timeout') break
    }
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
 * Calls the configured OpenRouter model (a free INTELLECT-4 slug by default) and falls back through the
 * other free models when a provider is overloaded, rate-limited, or returns nothing. Uses Vercel AI Gateway
 * only when no OpenRouter key exists. No paid web-search tool is attached; never fabricates an answer.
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
