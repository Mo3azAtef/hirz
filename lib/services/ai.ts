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

function configuredOpenRouter() {
  return Boolean(process.env.OPENROUTER_API_KEY)
}

export function aiStatus() {
  if (configuredOpenRouter()) {
    return {
      configured: true as const,
      provider: 'openrouter' as const,
      model: process.env.OPENROUTER_MODEL || 'qwen/qwen3-235b-a22b',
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

async function callOpenRouter(options: ChatOptions): Promise<AiResult> {
  const apiKey = process.env.OPENROUTER_API_KEY!
  const model = process.env.OPENROUTER_MODEL || 'qwen/qwen3-235b-a22b'
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: 'system', content: options.system },
      { role: 'user', content: options.prompt },
    ],
    max_tokens: options.maxTokens ?? 1200,
    temperature: options.temperature ?? 0.2,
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
      signal: AbortSignal.timeout(options.timeoutMs ?? 60000),
    })

    if (response.status === 401 || response.status === 403) {
      return { ok: false, code: 'auth', message: 'مفتاح OpenRouter غير صالح أو منتهي الصلاحية.', provider: 'openrouter' }
    }
    if (response.status === 402) {
      return { ok: false, code: 'quota', message: 'انتهى رصيد OpenRouter المتاح للمنصة.', provider: 'openrouter' }
    }
    if (response.status === 429) {
      return { ok: false, code: 'rate_limit', message: 'تجاوزت الخدمة حد الاستخدام المتاح. حاول بعد قليل.', provider: 'openrouter' }
    }
    if (!response.ok) {
      return { ok: false, code: 'error', message: 'تعذر إكمال الطلب من مزود الذكاء الاصطناعي.', provider: 'openrouter' }
    }

    const data = (await response.json()) as { choices?: Array<{ message?: Record<string, unknown> }>; error?: { message?: string } }
    if (data.error) {
      const message = String(data.error.message || '')
      if (/credits|balance|quota/i.test(message)) {
        return { ok: false, code: 'quota', message: 'انتهى رصيد OpenRouter المتاح للمنصة.', provider: 'openrouter' }
      }
      return { ok: false, code: 'error', message: 'أعاد مزود الذكاء الاصطناعي خطأً غير متوقع.', provider: 'openrouter' }
    }

    const message = data.choices?.[0]?.message
    const text = typeof message?.content === 'string' ? message.content.trim() : ''
    if (!text) {
      return { ok: false, code: 'error', message: 'لم يُرجع مزود الذكاء الاصطناعي إجابة صالحة.', provider: 'openrouter' }
    }
    return {
      ok: true,
      text,
      provider: 'openrouter',
      model,
      sources: message ? collectOpenRouterSources(message) : [],
    }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    return {
      ok: false,
      code: timedOut ? 'timeout' : 'error',
      message: timedOut ? 'استغرق الطلب وقتًا أطول من المتوقع. حاول مرة أخرى.' : 'تعذر الاتصال بمزود الذكاء الاصطناعي.',
      provider: 'openrouter',
    }
  }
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
