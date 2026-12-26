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
  /** Request live web search (OpenRouter server tool / Perplexity Sonar via Gateway). */
  search?: boolean
  timeoutMs?: number
}

const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions'

// Free OpenRouter models tried in order when the configured model is retired, rate-limited upstream, or the key has no paid credit.
const OPENROUTER_FALLBACK_MODELS = [
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'nvidia/nemotron-3.5-lightning:free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'z-ai/glm-5.3:free',
  'particle-ai/particle-1:free',
  'liquid/lfm-3-1.7b:free',
]

function openRouterKeys() {
  return [process.env.OPENROUTER_API_KEY, process.env.OPENROUTER_API_KEY_2].filter(
    (key, index, list): key is string => Boolean(key) && list.indexOf(key) === index,
  )
}

function openRouterModels() {
  return [process.env.OPENROUTER_MODEL, process.env.OPENROUTER_MODEL_2, ...OPENROUTER_FALLBACK_MODELS].filter(
    (model, index, list): model is string => Boolean(model) && list.indexOf(model) === index,
  )
}

function configuredOpenRouter() {
  return openRouterKeys().length > 0
}

export function aiStatus() {
  if (configuredOpenRouter()) {
    return {
      configured: true as const,
      provider: 'openrouter' as const,
      model: openRouterModels()[0],
      search: true,
    }
  }
  return {
    configured: true as const,
    provider: 'gateway' as const,
    model: process.env.AI_GATEWAY_MODEL || 'alibaba/qwen3.8-flash',
    search: Boolean(process.env.VERCEL) || Boolean(process.env.VERCEL_OIDC_TOKEN) || Boolean(process.env.VERCEL_ENV),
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
  // De-duplicate by URL
  return Array.from(new Map(sources.map((item) => [item.url, item])).values()).slice(0, 12)
}

type OpenRouterAttempt =
  | { kind: 'success'; result: AiSuccess }
  | { kind: 'next_model'; quota?: boolean; dailyLimit?: boolean }
  | { kind: 'timeout' }
  | { kind: 'next_key'; result: AiFailure }
  | { kind: 'fatal'; result: AiFailure }

async function requestOpenRouter(
  apiKey: string,
  model: string,
  options: ChatOptions,
  attemptTimeoutMs: number,
): Promise<OpenRouterAttempt> {
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: 'system', content: options.system },
      { role: 'user', content: options.prompt },
    ],
    max_tokens: options.maxTokens ?? 1200,
    temperature: options.temperature ?? 0.2,
    // Reasoning-capable free models otherwise burn the whole token budget on hidden reasoning and return empty content.
    reasoning: { enabled: false },
  }
  if (options.search) {
    body.tools = [
      {
        type: 'openrouter:web_search',
        parameters: { engine: 'auto', max_results: 5 },
      },
    ]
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
      return {
        kind: 'next_key',
        result: { ok: false, code: 'auth', message: 'مفتاح OpenRouter غير صالح أو منتهي الصلاحية.', provider: 'openrouter' },
      }
    }
    // 402/403 means this paid model needs credit; a zero-credit key can still run free models, so keep going.
    if (response.status === 402 || response.status === 403) {
      return { kind: 'next_model', quota: true }
    }
    if (response.status === 429) {
      const errorBody = (await response.json().catch(() => null)) as { error?: { message?: string; metadata?: { limit_source?: string } } } | null
      const detail = `${errorBody?.error?.message || ''} ${errorBody?.error?.metadata?.limit_source || ''}`
      return { kind: 'next_model', dailyLimit: /per-day|daily/i.test(detail) }
    }
    // 404 (retired/paid-only model), 400 (invalid model parameters) are worth retrying with another model.
    if (!response.ok) {
      return { kind: 'next_model' }
    }

    const data = (await response.json()) as { choices?: Array<{ message?: Record<string, unknown> }>; error?: { message?: string } }
    if (data.error) {
      const errorMessage = String(data.error.message || '')
      if (/credit|balance|quota|key limit/i.test(errorMessage)) {
        return { kind: 'next_model', quota: true }
      }
      return { kind: 'next_model' }
    }

    const message = data.choices?.[0]?.message
    const text = typeof message?.content === 'string' ? message.content.trim() : ''
    if (!text) {
      return { kind: 'next_model' }
    }
    return {
      kind: 'success',
      result: {
        ok: true,
        text,
        provider: 'openrouter',
        model,
        sources: collectOpenRouterSources(message || {}),
      },
    }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    if (timedOut) {
      return { kind: 'timeout' }
    }
    return {
      kind: 'fatal',
      result: { ok: false, code: 'error', message: 'تعذر الاتصال بمزود الذكاء الاصطناعي.', provider: 'openrouter' },
    }
  }
}

const OPENROUTER_RACE_WIDTH = 3

/** Runs a few models at once and keeps the first usable answer; free pools are flaky and sequentially waiting on a slow model burns the whole budget. */
function raceOpenRouterModels(
  apiKey: string,
  models: string[],
  options: ChatOptions,
  budgetMs: number,
): Promise<AiResult> {
  return new Promise((resolve) => {
    const queue = [...models]
    const attemptTimeout = Math.max(8000, Math.min(budgetMs - 3000, 45000))
    let pending = 0
    let settled = false
    let sawTimeout = false
    let sawQuota = false
    let sawDailyLimit = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const exhaustionFailure = (): AiFailure => {
      if (sawDailyLimit) {
        return {
          ok: false,
          code: 'quota',
          message: 'انتهت حصة الطلبات المجانية اليومية لمزوّد الذكاء الاصطناعي. حاول غدًا أو أضف رصيدًا إلى حساب OpenRouter.',
          provider: 'openrouter',
        }
      }
      if (sawQuota) {
        return { ok: false, code: 'quota', message: 'انتهى رصيد OpenRouter المتاح للمنصة.', provider: 'openrouter' }
      }
      if (sawTimeout) {
        return { ok: false, code: 'timeout', message: 'استغرق الطلب وقتًا أطول من المتوقع. حاول مرة أخرى.', provider: 'openrouter' }
      }
      return { ok: false, code: 'rate_limit', message: 'جميع النماذج المجانية مشغولة حاليًا. حاول بعد قليل.', provider: 'openrouter' }
    }

    const finish = (result: AiResult) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(result)
    }

    timer = setTimeout(() => finish(exhaustionFailure()), budgetMs)

    const launch = () => {
      if (settled || queue.length === 0) return
      const model = queue.shift()!
      pending += 1
      void requestOpenRouter(apiKey, model, options, attemptTimeout).then((attempt) => {
        pending -= 1
        if (settled) return
        if (attempt.kind === 'success' || attempt.kind === 'next_key' || attempt.kind === 'fatal') {
          finish(attempt.result)
          return
        }
        if (attempt.kind === 'timeout') sawTimeout = true
        if (attempt.kind === 'next_model' && attempt.quota) sawQuota = true
        if (attempt.kind === 'next_model' && attempt.dailyLimit) sawDailyLimit = true
        if (queue.length > 0) {
          launch()
          return
        }
        if (pending === 0) finish(exhaustionFailure())
      })
      if (pending < OPENROUTER_RACE_WIDTH && queue.length > 0) launch()
    }

    launch()
  })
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

  for (const apiKey of keys) {
    const remaining = deadline - Date.now()
    if (remaining < 6000) break
    const result = await raceOpenRouterModels(apiKey, models, options, remaining)
    if (result.ok) return result
    lastFailure = result
    // Only a bad key justifies replaying every model on the backup key.
    if (result.code !== 'auth') break
  }
  return lastFailure
}

async function callGateway(options: ChatOptions): Promise<AiResult> {
  const model = options.search
    ? process.env.AI_GATEWAY_SEARCH_MODEL || 'perplexity/sonar'
    : process.env.AI_GATEWAY_MODEL || 'alibaba/qwen3.8-flash'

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
          'خدمة الذكاء الاصطناعي غير مفعّلة حاليًا: إضافة مفتاح OPENROUTER_API_KEY أو تفعيل رصيد Vercel AI Gateway تشغّل هذه الميزة.',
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
 * Never fabricates an answer when no provider is reachable.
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
