'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardList, RotateCcw, TrendingUp } from 'lucide-react'
import { ASSESSMENT_SETS, gradeAssessment, type AssessmentResult } from '@/lib/assessments'
import { createClient } from '@/lib/supabase/client'
import { GuestNotice, PrintButton } from '@/components/ui-kit'

const BAND_TONE: Record<AssessmentResult['bandTone'], string> = {
  safe: 'text-verdict-safe border-verdict-safe/35 bg-verdict-safe/10',
  low: 'text-verdict-low border-verdict-low/35 bg-verdict-low/10',
  medium: 'text-verdict-medium border-verdict-medium/35 bg-verdict-medium/10',
  high: 'text-verdict-high border-verdict-high/35 bg-verdict-high/10',
}

export function AssessmentRunner({ kind, signedIn }: { kind: 'privacy' | 'security'; signedIn: boolean }) {
  const set = ASSESSMENT_SETS[kind]
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [step, setStep] = useState(0)
  const [finished, setFinished] = useState(false)
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const total = set.questions.length
  const question = set.questions[step]
  const answeredCount = Object.keys(answers).length
  const result = useMemo(() => (finished ? gradeAssessment(set, answers) : null), [finished, set, answers])

  function choose(optionIndex: number) {
    setAnswers((prev) => ({ ...prev, [question.id]: optionIndex }))
  }

  async function finish() {
    if (answeredCount < total) return
    setFinished(true)
    const graded = gradeAssessment(set, answers)

    if (!signedIn) return

    setSaving(true)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setSavedNote('انتهت الجلسة. سجّل الدخول وحاول مرة أخرى لحفظ النتيجة.')
        return
      }
      const { error } = await supabase.from('security_assessments').insert({
        user_id: user.id,
        kind,
        score: graded.score,
        max_score: graded.max,
        band: graded.band,
        answers: set.questions.map((q) => ({
          question_id: q.id,
          area: q.area,
          option_index: answers[q.id] ?? null,
          label: answers[q.id] !== undefined ? q.options[answers[q.id]].label : null,
          score: answers[q.id] !== undefined ? q.options[answers[q.id]].score : null,
        })),
        findings: {
          percent: graded.percent,
          strengths: graded.strengths,
          improvements: graded.improvements,
          plan: graded.plan,
        },
      })
      setSavedNote(error ? 'تعذر حفظ النتيجة، لكنها ظاهرة أمامك.' : 'تم حفظ النتيجة في سجلك.')
    } catch {
      setSavedNote('تعذر حفظ النتيجة، لكنها ظاهرة أمامك.')
    } finally {
      setSaving(false)
    }
  }

  function restart() {
    setAnswers({})
    setStep(0)
    setFinished(false)
    setSavedNote(null)
  }

  if (finished && result) {
    return (
      <div className="space-y-5">
        <section className="card-surface print-surface overflow-hidden">
          <div className="flex flex-col gap-6 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="text-xs text-muted-foreground">نتيجة {set.title}</p>
              <h2 className="mt-1 text-2xl font-bold">
                مستواك: <span className={BAND_TONE[result.bandTone].split(' ')[0]}>{result.band}</span>
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                حصلت على {result.score} من {result.max} نقطة ({result.percent}%).
              </p>
              {savedNote && <p className="mt-2 text-xs text-primary">{savedNote}</p>}
              {!signedIn && (
                <p className="mt-2 text-xs text-muted-foreground">
                  النتيجة غير محفوظة. سجّل الدخول لتخزين تقييماتك ومتابعة تطورك.
                </p>
              )}
            </div>
            <div className="flex items-center gap-4">
              <div className="relative flex size-28 items-center justify-center rounded-full" role="img" aria-label={`النتيجة ${result.percent} بالمئة`}>
                <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="url(#hirzRing)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${(result.percent / 100) * 263.9} 263.9`}
                  />
                  <defs>
                    <linearGradient id="hirzRing" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#00d5ff" />
                      <stop offset="55%" stopColor="#1677ff" />
                      <stop offset="100%" stopColor="#793cff" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="text-2xl font-bold">{result.percent}%</span>
              </div>
            </div>
          </div>

          <div className="grid gap-0 divide-y divide-border lg:grid-cols-2 lg:divide-x lg:divide-x-reverse lg:divide-y-0">
            <div className="space-y-5 p-5 sm:p-6">
              <div>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2 className="size-4 text-verdict-safe" aria-hidden="true" /> نقاط القوة
                </h3>
                {result.strengths.length === 0 ? (
                  <p className="text-sm text-muted-foreground">لا توجد نقاط قوة بارزة بعد — لكن كل تحسين صغير مهم.</p>
                ) : (
                  <ul className="space-y-2">
                    {result.strengths.map((item) => (
                      <li key={item.area} className="rounded-xl border border-verdict-safe/20 bg-verdict-safe/[0.06] px-3 py-2 text-sm">
                        <span className="block text-xs text-verdict-safe">{item.area}</span>
                        <span className="text-foreground/90">{item.text}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <TrendingUp className="size-4 text-verdict-medium" aria-hidden="true" /> ممارسات تحتاج إلى تحسين
                </h3>
                {result.improvements.length === 0 ? (
                  <p className="text-sm text-muted-foreground">لا توجد ممارسات ضعيفة في إجاباتك. حافظ على مستواك وراجع عاداتك دوريًا.</p>
                ) : (
                  <ul className="space-y-2">
                    {result.improvements.map((item) => (
                      <li key={item.area} className="rounded-xl border border-border bg-surface-1/50 px-3 py-2.5 text-sm">
                        <span className="block text-xs text-verdict-medium">{item.area}</span>
                        <span className="mt-0.5 block text-foreground/90">{item.recommendation}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <div>
                <h3 className="mb-2 text-sm font-semibold">خطة التحسين المقترحة</h3>
                <ol className="space-y-2.5">
                  {result.plan.map((item, index) => (
                    <li key={index} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
                      <span className="brand-gradient flex size-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-[#04121f]">
                        {index + 1}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-xl border border-border bg-surface-1/40 p-3 text-xs leading-relaxed text-muted-foreground">
                هذا التقييم توعوي ومبني على إجاباتك فقط، وليس تشخيصًا أمنيًا لحساباتك أو أجهزتك. لا يُرسل أي محتوى حساس إلى
                الخادم.
              </div>

              <div className="no-print flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={restart}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/70 px-4 py-2 text-sm font-medium hover:border-white/20"
                >
                  <RotateCcw className="size-4" aria-hidden="true" /> إعادة التقييم
                </button>
                <PrintButton label="طباعة / حفظ PDF" />
                {kind === 'privacy' ? (
                  <Link href="/accounts" className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/70 px-4 py-2 text-sm font-medium hover:border-white/20">
                    إلى مختبر كلمات المرور <ArrowLeft className="size-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <Link href="/academy" className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/70 px-4 py-2 text-sm font-medium hover:border-white/20">
                    ابدأ التعلّم في الأكاديمية <ArrowLeft className="size-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
              {saving && <p className="text-xs text-muted-foreground">جارٍ حفظ النتيجة…</p>}
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="card-surface p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <ClipboardList className="size-4 text-primary" aria-hidden="true" />
          <span className="font-semibold">{set.title}</span>
        </div>
        <span className="text-xs text-muted-foreground">
          السؤال {step + 1} من {total} · أُجيب عن {answeredCount}
        </span>
      </div>

      <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={step + 1} aria-label="تقدم التقييم">
        <div className="h-full rounded-full brand-gradient transition-all" style={{ width: `${((step + 1) / total) * 100}%` }} />
      </div>

      {step === 0 && <p className="mb-5 text-sm leading-relaxed text-muted-foreground">{set.intro}</p>}

      <fieldset key={question.id}>
        <legend className="text-xs font-medium text-primary/90">{question.area}</legend>
        <p className="mt-1.5 mb-4 text-base font-semibold leading-relaxed">{question.prompt}</p>
        <div className="space-y-2.5">
          {question.options.map((option, index) => {
            const selected = answers[question.id] === index
            return (
              <label
                key={option.label}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
                  selected
                    ? 'border-primary/55 bg-primary/10 text-foreground'
                    : 'border-border bg-surface-1/50 text-muted-foreground hover:border-white/20 hover:text-foreground'
                }`}
              >
                <input
                  type="radio"
                  name={question.id}
                  checked={selected}
                  onChange={() => choose(index)}
                  className="mt-0.5 size-4 shrink-0 accent-[#00d5ff]"
                />
                <span className="leading-relaxed">{option.label}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setStep((prev) => Math.max(0, prev - 1))}
          disabled={step === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/60 px-4 py-2 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          <ArrowRight className="size-4" aria-hidden="true" /> السابق
        </button>

        {step < total - 1 ? (
          <button
            type="button"
            onClick={() => setStep((prev) => Math.min(total - 1, prev + 1))}
            disabled={answers[question.id] === undefined}
            className="brand-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-[#04121f] disabled:opacity-40"
          >
            التالي <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void finish()}
            disabled={answeredCount < total || saving}
            className="brand-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-[#04121f] disabled:opacity-40"
          >
            عرض النتيجة <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {!signedIn && (
        <div className="mt-5">
          <GuestNotice
            href={`/auth/login?next=/${kind === 'privacy' ? 'privacy' : 'assessment'}`}
            message="يمكنك إكمال التقييم كزائر، لكن النتيجة لن تُحفظ. سجّل الدخول لحفظها ومتابعة تطورك."
          />
        </div>
      )}
      {answeredCount < total && step === total - 1 && (
        <p className="mt-3 text-xs text-muted-foreground">أجب عن جميع الأسئلة لتظهر النتيجة. {total - answeredCount} سؤال متبقٍ.</p>
      )}
    </div>
  )
}
