'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  CheckCircle2,
  Fish,
  GraduationCap,
  Lightbulb,
  ListChecks,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react'
import {
  PHISHING_ROUND_SIZE,
  createPhishingRound,
  gradePhishingRound,
  type PhishingGrade,
  type PhishingMessage,
} from '@/lib/phishing-sim'
import { createClient } from '@/lib/supabase/client'
import { GuestNotice } from '@/components/ui-kit'
import { PhishingMessageCard } from '@/components/phishing/phishing-message-card'

export interface PhishingRunRow {
  id: string
  score: number
  total: number
  created_at: string
}

interface Props {
  signedIn: boolean
  bestScore: number | null
  recentRuns: PhishingRunRow[]
}

type Phase = 'intro' | 'playing' | 'result'

const TONE_TEXT: Record<PhishingGrade['bandTone'], string> = {
  safe: 'text-verdict-safe',
  low: 'text-verdict-low',
  medium: 'text-verdict-medium',
  high: 'text-verdict-high',
}

const TONE_BOX: Record<PhishingGrade['bandTone'], string> = {
  safe: 'border-verdict-safe/35 bg-verdict-safe/10',
  low: 'border-verdict-low/35 bg-verdict-low/10',
  medium: 'border-verdict-medium/35 bg-verdict-medium/10',
  high: 'border-verdict-high/35 bg-verdict-high/10',
}

const QUICK_TIPS = [
  'لا تحكم من اسم المُرسِل وحده — انظر إلى النطاق والرقم.',
  'الاستعجال والتهديد وإخفاء المعلومة علامات متكررة في التصيد.',
  'لا تشارك رمز التحقق أو كلمة المرور مع أي شخص.',
]

function formatRunDate(value: string) {
  return new Date(value).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function PhishingSimulator({ signedIn, bestScore, recentRuns }: Props) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [round, setRound] = useState<PhishingMessage[]>([])
  const [index, setIndex] = useState(0)
  const [choices, setChoices] = useState<Record<string, boolean>>({})
  const [revealed, setRevealed] = useState(false)
  const [grade, setGrade] = useState<PhishingGrade | null>(null)
  const [best, setBest] = useState<number | null>(bestScore)
  const [newRecord, setNewRecord] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const feedbackRef = useRef<HTMLElement | null>(null)

  const current = round[index]
  const answeredCount = Object.keys(choices).length
  const correctSoFar = round.filter((message) => choices[message.id] === message.isPhishing).length

  useEffect(() => {
    if (revealed) feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [revealed])

  useEffect(() => {
    if (phase === 'result') window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [phase])

  function startRound() {
    setRound(createPhishingRound())
    setIndex(0)
    setChoices({})
    setRevealed(false)
    setGrade(null)
    setNewRecord(false)
    setSavedNote(null)
    setPhase('playing')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function answer(choice: boolean) {
    if (revealed || !current) return
    setChoices((prev) => ({ ...prev, [current.id]: choice }))
    setRevealed(true)
  }

  function next() {
    if (index < round.length - 1) {
      setIndex((prev) => prev + 1)
      setRevealed(false)
      return
    }
    void finish()
  }

  async function finish() {
    const graded = gradePhishingRound(round, choices)
    setGrade(graded)
    setPhase('result')

    if (!signedIn) return

    const beatBest = graded.score > (best ?? 0)
    setSaving(true)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setSavedNote('انتهت الجلسة. سجّل الدخول من جديد لحفظ النتيجة.')
        return
      }
      const { error } = await supabase.from('phishing_sim_runs').insert({
        user_id: user.id,
        score: graded.score,
        total: graded.total,
        best_streak: graded.bestStreak,
        answers: round.map((message) => ({
          message_id: message.id,
          channel: message.channel,
          expected: message.isPhishing,
          choice: choices[message.id],
          correct: choices[message.id] === message.isPhishing,
        })),
      })
      if (error) {
        setSavedNote('تعذّر حفظ النتيجة، لكنها ظاهرة أمامك.')
      } else {
        setSavedNote('تم حفظ النتيجة في سجلك.')
        if (beatBest) {
          setNewRecord(true)
          setBest(graded.score)
        }
      }
    } catch {
      setSavedNote('تعذّر حفظ النتيجة، لكنها ظاهرة أمامك.')
    } finally {
      setSaving(false)
    }
  }

  if (phase === 'intro') {
    return (
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card-surface p-5 sm:p-6 lg:col-span-2">
          <h2 className="text-lg font-bold">كيف تعمل المحاكاة؟</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            في كل جولة تصلك <span className="font-semibold text-foreground">{PHISHING_ROUND_SIZE} رسائل</span> واقعية: نصفها
            رسائل تصيد احتيالي ونصفها رسائل سليمة. اقرأ كل رسالة بتمعّن ثم قرّر: هل هي تصيد أم سليمة؟ بعد كل إجابة سنخبرك
            إن كنت محقًا والسبب، وفي النهاية تظهر نتيجتك من {PHISHING_ROUND_SIZE}.
          </p>

          <ol className="mt-5 space-y-3">
            {[
              { icon: ListChecks, title: 'اقرأ الرسالة جيدًا', text: 'راقب المُرسِل، النطاق، الرابط، ونبرة الرسالة.' },
              { icon: Target, title: 'اختر إجابتك', text: 'تصيد احتيالي أم رسالة سليمة — ثم يظهر التصحيح مع السبب.' },
              { icon: Trophy, title: 'اعرف نتيجتك', text: 'نتيجة من 10، وأفضل نتيجة تُحفظ في حسابك.' },
            ].map((step, stepIndex) => (
              <li key={step.title} className="flex items-start gap-3 rounded-xl border border-border bg-surface-1/50 p-3.5">
                <span className="brand-gradient flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-[#04121f]">
                  {stepIndex + 1}
                </span>
                <div className="flex items-center gap-3">
                  <step.icon className="hidden size-5 shrink-0 text-primary sm:block" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold">{step.title}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-5 rounded-xl border border-border bg-surface-1/40 p-3 text-xs leading-relaxed text-muted-foreground">
            جميع الرسائل والأسماء والنطاقات في المحاكاة وهمية لأغراض التدريب فقط، ولا تحتوي روابط قابلة للفتح. تعلّم هنا ثم
            طبّق على رسائلك الحقيقية عبر أداة تحليل الرسائل المشبوهة.
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={startRound}
              className="brand-gradient inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-[#04121f] transition-opacity hover:opacity-90"
            >
              ابدأ المحاكاة <ArrowLeft className="size-4" aria-hidden="true" />
            </button>
            <Link
              href="/scan/message"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/70 px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-white/20 hover:text-foreground"
            >
              <Fish className="size-4" aria-hidden="true" /> تحليل رسالة حقيقية
            </Link>
          </div>

          {!signedIn && (
            <div className="mt-5">
              <GuestNotice
                href="/auth/login?next=/phishing"
                message="يمكنك خوض المحاكاة كزائر، لكن النتيجة لن تُحفظ. سجّل الدخول لحفظ نتائجك ومتابعة أفضل درجة لك."
              />
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <section className="card-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Trophy className="size-4 text-verdict-medium" aria-hidden="true" /> أفضل نتيجة لك
              </h2>
              <span className="text-2xl font-bold text-primary">
                {best !== null ? `${best}/${PHISHING_ROUND_SIZE}` : '—'}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {best !== null
                ? 'حاول الوصول إلى 10/10 في جولة جديدة — كل جولة تختار رسائل مختلفة.'
                : signedIn
                  ? 'أكمل أول جولة وسنحفظ أفضل نتيجة لك تلقائيًا.'
                  : 'سجّل الدخول ليتم حفظ أفضل نتيجة لك.'}
            </p>
          </section>

          <section className="card-surface p-5">
            <h2 className="text-sm font-semibold">آخر جولاتك</h2>
            {recentRuns.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {signedIn ? 'لا توجد جولات محفوظة بعد. ابدأ الآن!' : 'النتائج المحفوظة تظهر هنا بعد تسجيل الدخول.'}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border text-sm">
                {recentRuns.map((run) => (
                  <li key={run.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="text-xs text-muted-foreground">{formatRunDate(run.created_at)}</span>
                    <span className="font-semibold text-foreground">
                      {run.score}/{run.total}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card-surface p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Lightbulb className="size-4 text-verdict-medium" aria-hidden="true" /> ثلاث قواعد ذهبية
            </h2>
            <ul className="mt-3 space-y-2.5">
              {QUICK_TIPS.map((tip) => (
                <li key={tip} className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    )
  }

  if (phase === 'result' && grade) {
    return (
      <div className="space-y-5">
        <section className="card-surface overflow-hidden">
          <div className="flex flex-col gap-6 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="text-xs text-muted-foreground">نتيجة محاكي رسائل التصيد</p>
              <h2 className="mt-1 text-2xl font-bold">
                تقييمك: <span className={TONE_TEXT[grade.bandTone]}>{grade.band}</span>
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                أجبت بشكل صحيح عن {grade.score} من {grade.total} رسائل ({grade.percent}%).
              </p>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{grade.bandNote}</p>
              {newRecord && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-verdict-medium/35 bg-verdict-medium/10 px-2.5 py-1 text-xs font-semibold text-verdict-medium">
                  <Trophy className="size-3.5" aria-hidden="true" /> رقم قياسي جديد!
                </p>
              )}
              {savedNote && <p className="mt-2 text-xs text-primary">{savedNote}</p>}
              {saving && <p className="mt-2 text-xs text-muted-foreground">جارٍ حفظ النتيجة…</p>}
              {!signedIn && (
                <div className="mt-4">
                  <GuestNotice
                    href="/auth/login?next=/phishing"
                    message="نتيجتك غير محفوظة. سجّل الدخول لحفظ جولاتك ومتابعة أفضل نتيجة لك."
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div
                className="relative flex size-28 shrink-0 items-center justify-center rounded-full"
                role="img"
                aria-label={`النتيجة ${grade.percent} بالمئة`}
              >
                <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="url(#phishRing)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${(grade.percent / 100) * 263.9} 263.9`}
                  />
                  <defs>
                    <linearGradient id="phishRing" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#00d5ff" />
                      <stop offset="55%" stopColor="#1677ff" />
                      <stop offset="100%" stopColor="#793cff" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="text-2xl font-bold">{grade.percent}%</span>
              </div>
            </div>
          </div>

          <div className="grid gap-3 p-5 sm:grid-cols-3 sm:p-6">
            <div className="rounded-xl border border-border bg-surface-1/50 p-4">
              <p className="text-xs text-muted-foreground">إجابات صحيحة</p>
              <p className="mt-1 text-xl font-bold">
                {grade.score} / {grade.total}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-1/50 p-4">
              <p className="text-xs text-muted-foreground">أطول سلسلة صحيحة</p>
              <p className="mt-1 text-xl font-bold">{grade.bestStreak}</p>
            </div>
            <div className="rounded-xl border border-border bg-surface-1/50 p-4">
              <p className="text-xs text-muted-foreground">تصيّد فاتك / إنذار خاطئ</p>
              <p className="mt-1 text-xl font-bold">
                {grade.missedPhishing} / {grade.falseAlarms}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-border p-5 sm:p-6">
            <button
              type="button"
              onClick={startRound}
              className="brand-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-[#04121f] transition-opacity hover:opacity-90"
            >
              <RotateCcw className="size-4" aria-hidden="true" /> جولة جديدة برسائل مختلفة
            </button>
            <Link
              href="/scan/message"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/70 px-4 py-2.5 text-sm font-medium transition-colors hover:border-white/20"
            >
              <Fish className="size-4" aria-hidden="true" /> افحص رسالة حقيقية
            </Link>
            <Link
              href="/academy"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/70 px-4 py-2.5 text-sm font-medium transition-colors hover:border-white/20"
            >
              <GraduationCap className="size-4" aria-hidden="true" /> تعلّم أكثر في الأكاديمية
            </Link>
          </div>
        </section>

        <section className="card-surface p-5 sm:p-6" aria-label="مراجعة الرسائل">
          <h2 className="text-lg font-bold">مراجعة الرسائل العشر</h2>
          <p className="mt-1 text-sm text-muted-foreground">راجع سبب كل إجابة — هذا هو الجزء الأهم للتعلّم.</p>

          <ul className="mt-4 space-y-3">
            {round.map((message, messageIndex) => {
              const userChoice = choices[message.id]
              const isCorrect = userChoice === message.isPhishing
              return (
                <li
                  key={message.id}
                  className={`rounded-2xl border p-4 ${
                    isCorrect ? 'border-verdict-safe/25 bg-verdict-safe/[0.04]' : 'border-verdict-critical/25 bg-verdict-critical/[0.05]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      {isCorrect ? (
                        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-verdict-safe" aria-hidden="true" />
                      ) : (
                        <XCircle className="mt-0.5 size-5 shrink-0 text-verdict-critical" aria-hidden="true" />
                      )}
                      <div>
                        <p className="text-sm font-semibold">
                          {messageIndex + 1}. {message.senderName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          الصحيح: {message.isPhishing ? 'تصيد احتيالي' : 'رسالة سليمة'} · إجابتك:{' '}
                          {userChoice === undefined ? '—' : userChoice ? 'تصيد احتيالي' : 'رسالة سليمة'}
                        </p>
                      </div>
                    </div>
                    <div
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${TONE_BOX[message.isPhishing ? 'high' : 'safe']} ${
                        message.isPhishing ? 'text-verdict-high' : 'text-verdict-safe'
                      }`}
                    >
                      {message.isPhishing ? 'تصيد احتيالي' : 'رسالة سليمة'}
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{message.explanation}</p>
                  <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-foreground/80">
                    <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-verdict-medium" aria-hidden="true" />
                    <span>{message.lesson}</span>
                  </p>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    )
  }

  if (!current) return null

  const userChoice = choices[current.id]
  const isCorrect = userChoice === current.isPhishing

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <PhishingMessageCard message={current} index={index} total={round.length} />

        {!revealed ? (
          <section className="card-surface p-4 sm:p-5" aria-label="اختر إجابتك">
            <p className="mb-3 text-sm font-semibold">برأيك، هذه الرسالة:</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => answer(true)}
                className="group flex items-center justify-center gap-2.5 rounded-2xl border-2 border-verdict-critical/45 bg-verdict-critical/10 px-4 py-4 text-sm font-bold text-verdict-critical transition-all hover:border-verdict-critical hover:bg-verdict-critical/20 active:scale-[0.98]"
              >
                <ShieldAlert className="size-5" aria-hidden="true" /> تصيد احتيالي
              </button>
              <button
                type="button"
                onClick={() => answer(false)}
                className="group flex items-center justify-center gap-2.5 rounded-2xl border-2 border-verdict-safe/45 bg-verdict-safe/10 px-4 py-4 text-sm font-bold text-verdict-safe transition-all hover:border-verdict-safe hover:bg-verdict-safe/20 active:scale-[0.98]"
              >
                <ShieldCheck className="size-5" aria-hidden="true" /> رسالة سليمة
              </button>
            </div>
          </section>
        ) : (
          <section
            ref={feedbackRef}
            className={`scroll-mt-24 overflow-hidden rounded-2xl border ${
              isCorrect ? 'border-verdict-safe/35 bg-verdict-safe/[0.06]' : 'border-verdict-critical/35 bg-verdict-critical/[0.06]'
            }`}
            aria-live="polite"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-3 sm:px-5">
              <p className={`flex items-center gap-2 text-sm font-bold ${isCorrect ? 'text-verdict-safe' : 'text-verdict-critical'}`}>
                {isCorrect ? (
                  <CheckCircle2 className="size-5" aria-hidden="true" />
                ) : (
                  <XCircle className="size-5" aria-hidden="true" />
                )}
                {isCorrect ? 'إجابة صحيحة، أحسنت!' : 'إجابة خاطئة'}
              </p>
              <span
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  current.isPhishing
                    ? 'border-verdict-high/35 bg-verdict-high/10 text-verdict-high'
                    : 'border-verdict-safe/35 bg-verdict-safe/10 text-verdict-safe'
                }`}
              >
                الإجابة الصحيحة: {current.isPhishing ? 'تصيد احتيالي' : 'رسالة سليمة'}
              </span>
            </div>

            <div className="space-y-4 p-4 sm:p-5">
              <p className="text-sm leading-relaxed text-foreground/90">{current.explanation}</p>

              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <ShieldAlert className="size-3.5" aria-hidden="true" />
                  {current.isPhishing ? 'علامات التصيد في هذه الرسالة' : 'لماذا تُعدّ هذه الرسالة سليمة؟'}
                </p>
                <ul className="space-y-1.5">
                  {current.clues.map((clue) => (
                    <li key={clue} className="flex gap-2 text-sm leading-relaxed text-foreground/85">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{clue}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-border bg-background/50 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-verdict-medium" aria-hidden="true" />
                <span>
                  <span className="font-semibold text-foreground">القاعدة الذهبية: </span>
                  {current.lesson}
                </span>
              </div>

              <button
                type="button"
                onClick={next}
                className="brand-gradient inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-[#04121f] transition-opacity hover:opacity-90 sm:w-auto"
              >
                {index < round.length - 1 ? 'الرسالة التالية' : 'عرض النتيجة'}
                <ArrowLeft className="size-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}
      </div>

      <aside className="space-y-4">
        <section className="card-surface p-5" aria-label="تقدمك">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">تقدّمك</h2>
            <span className="text-xs text-muted-foreground">
              {index + 1} من {round.length}
            </span>
          </div>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={round.length}
            aria-valuenow={revealed ? index + 1 : index + 0.5}
            aria-label="تقدم المحاكاة"
          >
            <div
              className="h-full rounded-full brand-gradient transition-all"
              style={{ width: `${((index + (revealed ? 1 : 0.5)) / round.length) * 100}%` }}
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-verdict-safe/25 bg-verdict-safe/[0.07] px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">صحيحة</p>
              <p className="text-lg font-bold text-verdict-safe">{correctSoFar}</p>
            </div>
            <div className="rounded-xl border border-verdict-critical/25 bg-verdict-critical/[0.07] px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">خاطئة</p>
              <p className="text-lg font-bold text-verdict-critical">{answeredCount - correctSoFar}</p>
            </div>
          </div>
        </section>

        <section className="card-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Trophy className="size-4 text-verdict-medium" aria-hidden="true" /> أفضل نتيجة لك
            </h2>
            <span className="text-lg font-bold text-primary">{best !== null ? `${best}/${PHISHING_ROUND_SIZE}` : '—'}</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {signedIn ? 'تُحفظ نتيجة كل جولة تلقائيًا في سجلك.' : 'سجّل الدخول لحفظ نتائجك وأفضل درجة لك.'}
          </p>
        </section>

        <section className="card-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Lightbulb className="size-4 text-verdict-medium" aria-hidden="true" /> تذكير سريع
          </h2>
          <ul className="mt-3 space-y-2.5">
            {QUICK_TIPS.map((tip) => (
              <li key={tip} className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  )
}
