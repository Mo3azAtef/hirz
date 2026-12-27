'use client'

import { useState } from 'react'
import { Bot, Send } from 'lucide-react'
import { RichText } from '@/components/rich-text'
import { ErrorNotice } from '@/components/ui-kit'
import { postJson } from '@/hooks/use-scan'

const SUGGESTIONS = [
  'هل مشاركة موقعي الحالي مع تطبيق مجهول آمنة؟',
  'ماذا أفعل قبل نشر صورة لابني في حسابي العام؟',
  'ما مخاطر منح تطبيق ألعاب صلاحية جهات الاتصال؟',
  'كيف أحمي بياناتي الشخصية في المتصفح؟',
]

export function DataAssistant() {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function ask(text: string) {
    const trimmed = text.trim()
    if (trimmed.length < 5) return
    setPending(true)
    setError(null)
    setAnswer(null)
    try {
      const payload = await postJson<{ ok: boolean; reply?: string; error?: string }>('/api/ai/chat', {
        messages: [
          {
            role: 'user',
            content: `سؤال من مساعد حماية البيانات الشخصية في حِرْز: ${trimmed}\n\nأجب بخطوات عملية قصيرة تناسب مستخدمًا غير متخصص، ولا تطلب مني أي بيانات حقيقية أو سرية.`,
          },
        ],
      })
      if (!payload.ok || !payload.reply) throw new Error(payload.error || 'لم نتمكن من توليد إجابة الآن.')
      setAnswer(payload.reply)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إكمال الطلب. حاول مرة أخرى.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="assistant-title" className="card-surface p-5 sm:p-6">
      <h2 id="assistant-title" className="flex items-center gap-2 text-lg font-bold">
        <Bot className="size-5 text-primary" aria-hidden="true" /> مساعد حماية البيانات الشخصية
      </h2>
      <p className="mt-1 mb-4 text-sm leading-relaxed text-muted-foreground">
        اطرح سؤالًا عن مشاركة معلومات معينة أو مخاطر أذونات التطبيقات. يُرسل سؤالك فقط إلى مزوّد الذكاء الاصطناعي (INTELLECT-4 أو بديل مجاني عبر OpenRouter) دون أي
        بيانات حسابك، فلا تكتب فيه معلومات سرية أو أرقامًا حقيقية.
      </p>

      <div className="mb-4 flex flex-wrap gap-2">
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => {
              setQuestion(suggestion)
              void ask(suggestion)
            }}
            disabled={pending}
            className="rounded-xl border border-border bg-surface-1/60 px-3 py-2 text-start text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
          >
            {suggestion}
          </button>
        ))}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          void ask(question)
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label htmlFor="privacy-question" className="sr-only">
          سؤالك عن الخصوصية
        </label>
        <input
          id="privacy-question"
          type="text"
          maxLength={800}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="اكتب سؤالك عن الخصوصية وحماية البيانات…"
          className="field h-11 flex-1"
        />
        <button
          type="submit"
          disabled={pending || question.trim().length < 5}
          className="brand-gradient inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-[#04121f] disabled:opacity-50"
        >
          <Send className="size-4" aria-hidden="true" /> {pending ? 'جارٍ الإجابة…' : 'اسأل'}
        </button>
      </form>

      {error && (
        <div className="mt-4">
          <ErrorNotice message={`${error} يمكنك أيضًا قراءة أدلة الخصوصية أدناه أو زيارة المساعد الذكي في قسمه المخصص.`} />
        </div>
      )}

      {answer && (
        <div className="mt-4 rounded-2xl border border-primary/20 bg-primary/[0.05] p-4" aria-live="polite">
          <RichText content={answer} />
          <p className="mt-2 text-[11px] text-muted-foreground">إجابة مولّدة بالذكاء الاصطناعي وقد تحتوي أخطاء؛ راجع إعدادات خدمتك الرسمية.</p>
        </div>
      )}
    </section>
  )
}
