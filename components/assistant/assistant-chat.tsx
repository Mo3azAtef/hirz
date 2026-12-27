'use client'

import { useEffect, useRef, useState } from 'react'
import { Bot, ExternalLink, Plus, Send, ShieldCheck, User } from 'lucide-react'
import { RichText } from '@/components/rich-text'
import { postJson } from '@/hooks/use-scan'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ChatResponse {
  ok: boolean
  reply?: string
  error?: string
  provider?: string
  model?: string
  sources?: { title: string; url: string }[]
}

const SUGGESTIONS = [
  'كيف أعرف أن الرسالة التي وصلتني تصيد؟',
  'ما الفرق بين المصادقة الثنائية عبر SMS وتطبيق المصادقة؟',
  'فتحت رابطًا مشبوهًا وسجلت بياناتي — ماذا أفعل الآن؟',
  'كيف أتحقق من صورة منتشرة قبل نشرها؟',
  'اشرح لي كيف تعمل كلمات المرور وعبارات المرور.',
]

export function AssistantChat() {
  const [messages, setMessages] = useState<(ChatMessage & { sources?: { title: string; url: string }[]; meta?: string; isError?: boolean })[]>([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, pending])

  async function send(text: string) {
    const trimmed = text.trim()
    if (trimmed.length < 2 || pending) return
    const history = [...messages.filter((message) => !message.isError), { role: 'user' as const, content: trimmed }]
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }])
    setInput('')
    setPending(true)

    try {
      const payload = await postJson<ChatResponse>('/api/ai/chat', {
        messages: history.slice(-12).map((message) => ({ role: message.role, content: message.content })),
      })
      if (!payload.ok || !payload.reply) throw new Error(payload.error || 'لم يُرجع المساعد إجابة.')
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: payload.reply!,
          sources: payload.sources,
          meta: payload.provider ? `${payload.provider}${payload.model ? ` / ${payload.model}` : ''}` : undefined,
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err instanceof Error ? err.message : 'تعذر إكمال الطلب.',
          isError: true,
        },
      ])
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="card-surface flex min-h-[70vh] flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2 text-sm">
          <span className="flex size-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
            <Bot className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-semibold">مساعد حِرْز الذكي</p>
            <p className="text-[11px] text-muted-foreground">INTELLECT-4 أو بديل مجاني عبر OpenRouter — محادثتك لا تُحفظ على الخادم</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMessages([])}
          disabled={messages.length === 0 || pending}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          <Plus className="size-3.5" aria-hidden="true" /> محادثة جديدة
        </button>
      </div>

      <div className="scroll-slim flex-1 space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
        {messages.length === 0 && (
          <div className="mx-auto max-w-xl py-4 text-center">
            <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/20 to-brand-violet/15 text-primary">
              <ShieldCheck className="size-6" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold">اسأل عن أي مفهوم أو موقف رقمي</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              يشرح لك المساعد المفاهيم السيبرانية، يفسّر تقارير الفحص، يقترح خطوات حماية، ويوجّهك إلى الأداة المناسبة في حِرْز.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void send(suggestion)}
                  className="rounded-xl border border-border bg-surface-1/60 px-3 py-2 text-start text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <div key={index} className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <span
              className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border ${
                message.role === 'user'
                  ? 'border-border bg-surface-2 text-muted-foreground'
                  : 'border-primary/25 bg-primary/10 text-primary'
              }`}
            >
              {message.role === 'user' ? <User className="size-4" aria-hidden="true" /> : <Bot className="size-4" aria-hidden="true" />}
            </span>
            <div
              className={`max-w-[85%] rounded-2xl border px-4 py-3 sm:max-w-[78%] ${
                message.role === 'user'
                  ? 'border-border bg-surface-2/70 text-foreground'
                  : message.isError
                    ? 'border-verdict-medium/35 bg-verdict-medium/10 text-verdict-medium'
                    : 'border-primary/15 bg-primary/[0.04]'
              }`}
            >
              {message.isError ? (
                <p className="text-sm leading-relaxed">
                  {message.content}
                  <span className="mt-1 block text-xs text-muted-foreground">
                    يمكنك متابعة استخدام الأدوات الأخرى في حِرْز دون الحاجة إلى المساعد الذكي.
                  </span>
                </p>
              ) : message.role === 'assistant' ? (
                <>
                  <RichText content={message.content} />
                  {message.sources && message.sources.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-border/70 pt-2">
                      {message.sources.map((source, sourceIndex) => (
                        <li key={sourceIndex}>
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                          >
                            {source.title} <ExternalLink className="size-3" aria-hidden="true" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {message.meta && <p className="mt-2 text-[10px] text-muted-foreground/80">المزوّد: {message.meta}</p>}
                </>
              ) : (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
              )}
            </div>
          </div>
        ))}

        {pending && (
          <div className="flex gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
              <Bot className="size-4" aria-hidden="true" />
            </span>
            <div className="flex items-center gap-2 rounded-2xl border border-primary/15 bg-primary/[0.04] px-4 py-3 text-sm text-muted-foreground">
              <span className="size-2 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
              <span className="size-2 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
              <span className="size-2 animate-bounce rounded-full bg-primary" />
              <span className="ms-1 text-xs">جارٍ التفكير…</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          void send(input)
        }}
        className="border-t border-border p-3 sm:p-4"
      >
        <div className="flex items-end gap-2">
          <label htmlFor="assistant-input" className="sr-only">
            رسالتك للمساعد
          </label>
          <textarea
            id="assistant-input"
            rows={1}
            maxLength={4000}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                if (event.nativeEvent.isComposing || event.keyCode === 229) return
                event.preventDefault()
                void send(input)
              }
            }}
            placeholder="اكتب سؤالك… (Enter للإرسال، Shift+Enter لسطر جديد)"
            className="field max-h-40 min-h-11 flex-1 resize-y py-2.5"
          />
          <button
            type="submit"
            disabled={pending || input.trim().length < 2}
            className="brand-gradient inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-[#04121f] disabled:opacity-50"
            aria-label="إرسال الرسالة"
          >
            <Send className="size-4.5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          المساعد للتوعية والدعم الدفاعي فقط. لا يفحص ملفاتك أو روابطك بنفسه ولا يضمن سلامة جهازك أو حساباتك، ولا ترسل له كلمات
          مرور أو رموز تحقق. المحادثة موجودة في متصفحك فقط ولا تُحفظ في قاعدة البيانات.
        </p>
      </form>
    </div>
  )
}
