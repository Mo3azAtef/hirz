'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleHelp,
  GraduationCap,
  ListChecks,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { RichText } from '@/components/rich-text'
import { GuestNotice } from '@/components/ui-kit'
import { createClient } from '@/lib/supabase/client'
import type { QuizQuestionRow } from '@/lib/academy'

interface Props {
  course: { id: string; slug: string; title: string }
  lesson: { id: string; slug: string; title: string; summary: string | null; content: string; duration_minutes: number; order_index: number }
  questions: QuizQuestionRow[]
  completed: boolean
  signedIn: boolean
  prevLesson: { slug: string; title: string } | null
  nextLesson: { slug: string; title: string } | null
}

export function LessonView({ course, lesson, questions, completed, signedIn, prevLesson, nextLesson }: Props) {
  const [isCompleted, setIsCompleted] = useState(completed)
  const [saving, setSaving] = useState(false)
  const [progressMsg, setProgressMsg] = useState<string | null>(null)

  const [selected, setSelected] = useState<Record<string, number>>({})
  const [submitted, setSubmitted] = useState(false)
  const [score, setScore] = useState(0)
  const [quizMsg, setQuizMsg] = useState<string | null>(null)

  const allAnswered = questions.length > 0 && questions.every((question) => selected[question.id] !== undefined)

  async function markCompleted() {
    if (!signedIn) return
    setSaving(true)
    setProgressMsg(null)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setProgressMsg('انتهت الجلسة. سجّل الدخول لحفظ التقدم.')
        return
      }
      const { error } = await supabase.from('lesson_progress').upsert(
        { user_id: user.id, lesson_id: lesson.id, course_id: course.id },
        { onConflict: 'user_id,lesson_id', ignoreDuplicates: true },
      )
      if (error) {
        setProgressMsg('تعذر حفظ التقدم. حاول مرة أخرى.')
        return
      }
      setIsCompleted(true)
      setProgressMsg('تم تسجيل الدرس كمكتمل')
    } catch {
      setProgressMsg('تعذر حفظ التقدم. حاول مرة أخرى.')
    } finally {
      setSaving(false)
    }
  }

  async function submitQuiz() {
    if (!allAnswered) return
    let correct = 0
    const answers = questions.map((question) => {
      const chosen = selected[question.id]
      const isCorrect = chosen === question.correct_index
      if (isCorrect) correct += 1
      return { question_id: question.id, selected: chosen ?? null, correct_index: question.correct_index, is_correct: isCorrect }
    })
    setScore(correct)
    setSubmitted(true)

    if (signedIn) {
      try {
        const supabase = createClient()
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (user) {
          const { error } = await supabase.from('quiz_attempts').insert({
            user_id: user.id,
            course_id: course.id,
            lesson_id: lesson.id,
            score: correct,
            total: questions.length,
            answers,
          })
          setQuizMsg(error ? 'تعذر حفظ النتيجة في سجلك.' : 'تم حفظ نتيجة الاختبار في سجلك.')
        }
      } catch {
        setQuizMsg('تعذر حفظ النتيجة في سجلك.')
      }
    }
  }

  function retryQuiz() {
    setSelected({})
    setSubmitted(false)
    setQuizMsg(null)
  }

  return (
    <div className="space-y-6">
      <article className="card-surface p-5 sm:p-7">
        <RichText content={lesson.content} />
      </article>

      <div className="card-surface flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold">
            <GraduationCap className="size-4 text-primary" aria-hidden="true" />
            {isCompleted ? 'أكملت هذا الدرس' : 'أكملت قراءة الدرس؟'}
          </p>
          {progressMsg && <p className="mt-1 text-xs text-primary">{progressMsg}</p>}
          {!signedIn && (
            <p className="mt-1 text-xs text-muted-foreground">تسجيل الدخول يحفظ تقدمك وشاراتك تلقائيًا.</p>
          )}
        </div>
        {signedIn ? (
          <button
            type="button"
            onClick={() => void markCompleted()}
            disabled={isCompleted || saving}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-opacity ${
              isCompleted
                ? 'border border-verdict-safe/40 bg-verdict-safe/10 text-verdict-safe'
                : 'brand-gradient text-[#04121f] hover:opacity-90 disabled:opacity-60'
            }`}
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {isCompleted ? 'مكتمل' : saving ? 'جارٍ الحفظ…' : 'تحديد كمكتمل'}
          </button>
        ) : (
          <Link
            href={`/auth/login?next=/academy/${course.slug}/${lesson.slug}`}
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            سجّل الدخول لحفظ التقدم
          </Link>
        )}
      </div>

      {questions.length > 0 && (
        <section className="card-surface p-5 sm:p-6" aria-labelledby="quiz-title">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="quiz-title" className="flex items-center gap-2 text-base font-bold">
              <ListChecks className="size-5 text-primary" aria-hidden="true" /> اختبار سريع
            </h2>
            <span className="text-xs text-muted-foreground">{questions.length} أسئلة · اختر إجابة واحدة لكل سؤال</span>
          </div>

          <div className="space-y-5">
            {questions.map((question, qIndex) => {
              const chosen = selected[question.id]
              return (
                <fieldset key={question.id} className="rounded-2xl border border-border bg-surface-1/40 p-4">
                  <legend className="px-1 text-sm font-semibold leading-relaxed">
                    {qIndex + 1}. {question.question}
                  </legend>
                  <div className="mt-3 space-y-2">
                    {question.options.map((option, optionIndex) => {
                      const isChosen = chosen === optionIndex
                      const isCorrect = optionIndex === question.correct_index
                      let classes = 'border-border bg-background/40 text-muted-foreground hover:border-white/20'
                      if (!submitted && isChosen) classes = 'border-primary/55 bg-primary/10 text-foreground'
                      if (submitted && isCorrect) classes = 'border-verdict-safe/50 bg-verdict-safe/10 text-verdict-safe'
                      if (submitted && isChosen && !isCorrect) classes = 'border-verdict-critical/50 bg-verdict-critical/10 text-verdict-critical'
                      return (
                        <label key={optionIndex} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors ${classes}`}>
                          <input
                            type="radio"
                            name={question.id}
                            disabled={submitted}
                            checked={isChosen}
                            onChange={() => setSelected((prev) => ({ ...prev, [question.id]: optionIndex }))}
                            className="mt-0.5 size-4 shrink-0 accent-[#00d5ff]"
                          />
                          <span className="flex-1 leading-relaxed">{option}</span>
                          {submitted && isCorrect && <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-label="الإجابة الصحيحة" />}
                          {submitted && isChosen && !isCorrect && <XCircle className="mt-0.5 size-4 shrink-0" aria-label="إجابة خاطئة" />}
                        </label>
                      )
                    })}
                  </div>
                  {submitted && (
                    <p className="mt-3 flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/[0.05] p-3 text-xs leading-relaxed text-muted-foreground">
                      <CircleHelp className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        <span className="font-medium text-foreground">التوضيح: </span>
                        {question.explanation}
                      </span>
                    </p>
                  )}
                </fieldset>
              )
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {!submitted ? (
              <button
                type="button"
                onClick={() => void submitQuiz()}
                disabled={!allAnswered}
                className="brand-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-[#04121f] disabled:opacity-40"
              >
                <ListChecks className="size-4" aria-hidden="true" /> تحقق من الإجابات
              </button>
            ) : (
              <button
                type="button"
                onClick={retryQuiz}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/70 px-4 py-2.5 text-sm font-medium hover:border-white/20"
              >
                <RotateCcw className="size-4" aria-hidden="true" /> إعادة المحاولة
              </button>
            )}
            {submitted && (
              <p className="text-sm font-semibold" aria-live="polite">
                نتيجتك: <span className={score === questions.length ? 'text-verdict-safe' : score >= questions.length / 2 ? 'text-verdict-medium' : 'text-verdict-critical'}>{score} من {questions.length}</span>
                {quizMsg && <span className="ms-2 text-xs font-normal text-muted-foreground">· {quizMsg}</span>}
              </p>
            )}
            {!submitted && !allAnswered && (
              <p className="text-xs text-muted-foreground">أجب عن جميع الأسئلة لرؤية النتيجة والتوضيحات.</p>
            )}
          </div>

          {!signedIn && (
            <div className="mt-4">
              <GuestNotice
                href={`/auth/login?next=/academy/${course.slug}/${lesson.slug}`}
                message="نتائج الاختبارات تُحفظ في سجلك بعد تسجيل الدخول، وستظهر ضمن تقاريرك."
              />
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {prevLesson ? (
          <Link
            href={`/academy/${course.slug}/${prevLesson.slug}`}
            className="inline-flex max-w-xs items-center gap-2 rounded-xl border border-border bg-surface-1/60 px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">السابق: {prevLesson.title}</span>
          </Link>
        ) : (
          <Link
            href={`/academy/${course.slug}`}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/60 px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="size-4" aria-hidden="true" /> صفحة المسار
          </Link>
        )}
        {nextLesson && (
          <Link
            href={`/academy/${course.slug}/${nextLesson.slug}`}
            className="brand-gradient inline-flex max-w-xs items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#04121f]"
          >
            <span className="truncate">الدرس التالي: {nextLesson.title}</span>
            <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  )
}
