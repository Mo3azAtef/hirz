'use client'

import { useState } from 'react'
import { Bot, Link2Off, MessageSquareWarning, ShieldAlert } from 'lucide-react'
import { RichText } from '@/components/rich-text'
import { SeverityBadge, VerdictPill } from '@/components/verdict-badge'
import { ErrorNotice, LoadingBlock } from '@/components/ui-kit'
import { postJson, useScan } from '@/hooks/use-scan'
import { SEVERITY_LABELS, type ScanReport, type Severity, type SourceResult } from '@/lib/types'
import { verdictTone } from '@/lib/verdict-labels'

interface MessageIndicator {
  code: string
  label: string
  severity: Severity
  evidence: string
}

interface MessageAnalysis {
  verdict: string
  verdictLabel: string
  severity: Severity
  score: number
  indicators: MessageIndicator[]
  links: string[]
  recommendations: string[]
}

interface MessageResponse {
  analysis: MessageAnalysis
  ai: {
    ok: boolean
    provider?: string
    model?: string
    explanation?: string
    sources?: { title: string; url: string }[]
    message?: string
  } | null
}

export function MessageAnalyzer() {
  const [text, setText] = useState('')
  const [consent, setConsent] = useState(false)
  const [response, setResponse] = useState<MessageResponse | null>(null)
  const { report, error, pending, savedNote, run, reset } = useScan()

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setResponse(null)
    await run(async () => {
      const payload = await postJson<MessageResponse>('/api/analyze/message', { text, explain: consent })
      setResponse(payload)
      const { analysis, ai } = payload
      const sources: SourceResult[] = [
        {
          source: 'hirz-rules',
          label: 'تحليل قواعد حِرْز المحلي',
          status: 'ok',
          verdict: analysis.verdict,
          detail: `اكتُشفت ${analysis.indicators.length} مؤشرات بقواعد لغوية محددة.`,
        },
      ]
      if (ai?.ok) {
        sources.push({
          source: ai.provider || 'ai',
          label: 'تفسير بالذكاء الاصطناعي',
          status: 'ok',
          detail: `المزوّد: ${ai.provider} — النموذج: ${ai.model}`,
        })
      }
      const next: ScanReport = {
        type: 'message',
        target: text.trim().slice(0, 140).replace(/\s+/g, ' '),
        targetDetail: `درجة الاشتباه ${analysis.score}/100`,
        verdict: analysis.verdict,
        severity: analysis.severity,
        source: ai?.ok ? `rules+${ai.provider}` : 'hirz-rules',
        sources,
        reasons: analysis.indicators.map((item) => `${item.label}: «${item.evidence}»`),
        recommendations: analysis.recommendations,
        meta: {
          score: analysis.score,
          indicators: analysis.indicators,
          linksFound: analysis.links.length,
          aiUsed: Boolean(ai?.ok),
          note: 'التحليل يعتمد على مؤشرات لغوية وقواعد معروفة، ولا يمكنه الجزم بنية المرسل من النص وحده.',
        },
        createdAt: new Date().toISOString(),
      }
      return next
    })
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="card-surface p-5 sm:p-6">
        <label htmlFor="message-text" className="mb-2 block text-sm font-semibold">
          الصق الرسالة المشبوهة
        </label>
        <textarea
          id="message-text"
          rows={7}
          maxLength={8000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="مثال: عزيزي العميل، تم تعليق حسابك. أرسل رمز التحقق فورًا عبر هذا الرابط خلال 24 ساعة…"
          className="field min-h-40 resize-y leading-relaxed"
        />
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>{text.length} / 8000 حرف</span>
          <span>لا تُرسل رسائل تحتوي كلمات مرورك أو بياناتك البنكية الحقيقية.</span>
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-surface-1/50 p-3 text-sm">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className="mt-0.5 size-4 accent-[#00d5ff]"
          />
          <span className="leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">أوافق على إرسال نص الرسالة إلى مزوّد ذكاء اصطناعي خارجي</span> لتفسير
            المؤشرات. بدون موافقتك يُنفَّذ التحليل بالقواعد المحلية فقط دون إرسال النص لأي طرف خارجي. لا تُرسل رسائل تحتوي
            أسرارًا حقيقية.
          </span>
        </label>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending || text.trim().length < 15}
            className="brand-gradient inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-[#04121f] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <MessageSquareWarning className="size-4" aria-hidden="true" />
            {pending ? 'جارٍ التحليل…' : 'حلّل الرسالة'}
          </button>
          <button
            type="button"
            onClick={() => {
              setText('')
              setResponse(null)
              reset()
            }}
            className="rounded-xl border border-border px-4 py-2.5 text-sm text-muted-foreground hover:border-white/20 hover:text-foreground"
          >
            مسح
          </button>
          <span className="text-xs text-muted-foreground">
            التحليل لا يجزم بنية المرسل، بل يرصد مؤشرات الهندسة الاجتماعية المعروفة.
          </span>
        </div>
      </form>

      {pending && <LoadingBlock label="جارٍ مطابقة الرسالة مع مؤشرات التصيد والاحتيال…" />}
      {error && <ErrorNotice message={error} />}

      {response && (
        <section aria-live="polite" className="card-surface overflow-hidden">
          <div className="border-b border-border p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">نتيجة تحليل الرسالة</p>
                <h2 className={`mt-1 text-xl font-bold sm:text-2xl ${verdictTone(response.analysis.severity)}`}>
                  {response.analysis.verdictLabel}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  درجة الاشتباه {response.analysis.score}/100 · الخطورة {SEVERITY_LABELS[response.analysis.severity]}
                  {savedNote ? ` · ${savedNote}` : ''}
                </p>
              </div>
              <SeverityBadge severity={response.analysis.severity} />
            </div>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={`درجة الاشتباه ${response.analysis.score} من 100`}>
              <div
                className="h-full rounded-full brand-gradient transition-all"
                style={{ width: `${Math.max(4, response.analysis.score)}%` }}
              />
            </div>
          </div>

          <div className="grid gap-0 divide-y divide-border lg:grid-cols-5 lg:divide-x lg:divide-x-reverse lg:divide-y-0">
            <div className="space-y-5 p-5 sm:p-6 lg:col-span-3">
              <div>
                <h3 className="mb-2 text-sm font-semibold">مؤشرات الاشتباه</h3>
                {response.analysis.indicators.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    لم ترصد القواعد مؤشرات معروفة. هذا لا يضمن أن الرسالة صادقة، خصوصًا إذا طلبت بيانات أو دفعًا.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {response.analysis.indicators.map((indicator, index) => (
                      <li key={`${indicator.code}-${index}`} className="rounded-xl border border-border bg-surface-1/50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-sm font-medium">
                            <ShieldAlert className={`size-4 ${verdictTone(indicator.severity)}`} aria-hidden="true" />
                            {indicator.label}
                          </span>
                          <VerdictPill tone={indicator.severity === 'critical' || indicator.severity === 'high' ? 'danger' : 'neutral'}>
                            {SEVERITY_LABELS[indicator.severity]}
                          </VerdictPill>
                        </div>
                        <p className="mt-1.5 rounded-lg bg-background/60 px-2.5 py-1.5 text-xs text-muted-foreground" dir="auto">
                          «{indicator.evidence}»
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {response.analysis.links.length > 0 && (
                <div>
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <Link2Off className="size-4 text-verdict-medium" aria-hidden="true" /> روابط وردت في الرسالة (غير قابلة للنقر)
                  </h3>
                  <ul className="space-y-1.5">
                    {response.analysis.links.map((link, index) => (
                      <li key={index} className="rounded-lg border border-border bg-background/50 px-3 py-2 font-mono text-xs break-all text-muted-foreground" dir="ltr">
                        {link}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">
                    لا تفتح هذه الروابط هنا. يمكنك نسخها وفحصها من أداة فحص الروابط قبل أي خطوة أخرى.
                  </p>
                </div>
              )}

              <div>
                <h3 className="mb-2 text-sm font-semibold">ماذا تفعل؟</h3>
                <ul className="space-y-2">
                  {response.analysis.recommendations.map((item, index) => (
                    <li key={index} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-4 p-5 sm:p-6 lg:col-span-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Bot className="size-4 text-primary" aria-hidden="true" /> تفسير الذكاء الاصطناعي
              </h3>
              {!consent && (
                <p className="rounded-xl border border-border bg-surface-1/50 p-3 text-xs leading-relaxed text-muted-foreground">
                  لم توافق على المعالجة الخارجية، لذلك اقتصر التحليل على قواعد حِرْز المحلية. فعّل الخيار أعلاه للحصول على
                  شرح إضافي من INTELLECT-4.
                </p>
              )}
              {consent && response.ai?.ok && response.ai.explanation && (
                <>
                  <div className="rounded-xl border border-primary/20 bg-primary/[0.05] p-3.5">
                    <RichText content={response.ai.explanation} />
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    هذا النص إنتاج ذكاء اصطناعي ({response.ai.provider} / {response.ai.model}) وقد يخطئ؛ النتائج والقواعد
                    أعلاه هي الأساس.
                  </p>
                </>
              )}
              {consent && response.ai && !response.ai.ok && (
                <p className="rounded-xl border border-verdict-medium/30 bg-verdict-medium/10 p-3 text-xs leading-relaxed text-verdict-medium">
                  تعذر توليد التفسير الذكي: {response.ai.message} التحليل القائم على القواعد أعلاه مكتمل.
                </p>
              )}
              {report?.meta && (
                <div className="rounded-xl border border-border bg-surface-1/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
                  لم يُحفظ نص الرسالة كاملًا في سجلك؛ يُحفظ فقط مقتطف قصير وعدد المؤشرات والنتيجة.
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
