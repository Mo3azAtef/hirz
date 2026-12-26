'use client'

import { useState } from 'react'
import { BookOpen, Plus, Save, Trash2 } from 'lucide-react'
import { ErrorNotice } from '@/components/ui-kit'
import { createClient } from '@/lib/supabase/client'
import { LEVEL_LABELS, type CourseRow, type LessonRow, type QuizQuestionRow } from '@/lib/academy'

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

export function AcademyManager({
  courses: initialCourses,
  lessons: initialLessons,
  questions: initialQuestions,
}: {
  courses: CourseRow[]
  lessons: LessonRow[]
  questions: QuizQuestionRow[]
}) {
  const [courses, setCourses] = useState(initialCourses)
  const [lessons, setLessons] = useState(initialLessons)
  const [questions, setQuestions] = useState(initialQuestions)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [courseForm, setCourseForm] = useState({
    slug: '',
    title: '',
    subtitle: '',
    description: '',
    level: 'beginner',
    accent: 'cyan',
    icon: 'shield',
    order_index: String(courses.length + 1),
  })

  async function addCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    const slug = slugify(courseForm.slug || courseForm.title)
    if (!slug || courseForm.title.trim().length < 3) {
      setError('أدخل عنوانًا صحيحًا للمسار (3 أحرف على الأقل) ومعرّفًا لاتينيًا.')
      return
    }
    setBusy(true)
    const supabase = createClient()
    const { data, error: insertError } = await supabase
      .from('academy_courses')
      .insert({
        slug,
        title: courseForm.title.trim().slice(0, 120),
        subtitle: courseForm.subtitle.trim().slice(0, 200) || null,
        description: courseForm.description.trim().slice(0, 2000) || null,
        level: courseForm.level,
        accent: courseForm.accent,
        icon: courseForm.icon,
        order_index: Number(courseForm.order_index) || 0,
        published: true,
      })
      .select('id, slug, title, subtitle, description, level, accent, icon, order_index, published')
      .single()
    setBusy(false)
    if (insertError || !data) {
      setError(insertError?.code === '23505' ? 'هذا المعرّف (slug) مستخدم مسبقًا.' : 'تعذر إنشاء المسار. حاول مرة أخرى.')
      return
    }
    setCourses((prev) => [...prev, { ...(data as CourseRow), published: true }].sort((a, b) => a.order_index - b.order_index))
    setCourseForm({ slug: '', title: '', subtitle: '', description: '', level: 'beginner', accent: 'cyan', icon: 'shield', order_index: String(courses.length + 2) })
    setMessage('تم إنشاء المسار الجديد')
  }

  async function deleteCourse(course: CourseRow) {
    if (!window.confirm(`حذف مسار «${course.title}» سيحذف كل دروسه وأسئلته. هل أنت متأكد؟`)) return
    setError(null)
    const supabase = createClient()
    const { error: deleteError } = await supabase.from('academy_courses').delete().eq('id', course.id)
    if (deleteError) {
      setError('تعذر حذف المسار.')
      return
    }
    setCourses((prev) => prev.filter((item) => item.id !== course.id))
    setLessons((prev) => prev.filter((item) => item.course_id !== course.id))
    setQuestions((prev) => prev.filter((item) => item.course_id !== course.id))
    setMessage('تم حذف المسار')
  }

  return (
    <div className="space-y-5">
      {error && <ErrorNotice message={error} />}
      {message && <p className="text-sm text-verdict-safe">{message}</p>}

      <details className="card-surface p-5">
        <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <Plus className="size-4 text-primary" aria-hidden="true" /> إضافة مسار تعليمي جديد
        </summary>
        <form onSubmit={addCourse} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="course-title" className="mb-1 block text-xs text-muted-foreground">عنوان المسار</label>
            <input id="course-title" required value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} className="field" placeholder="مثال: أمن الأجهزة المحمولة" />
          </div>
          <div>
            <label htmlFor="course-slug" className="mb-1 block text-xs text-muted-foreground">المعرّف (slug لاتيني)</label>
            <input id="course-slug" dir="ltr" value={courseForm.slug} onChange={(e) => setCourseForm({ ...courseForm, slug: e.target.value })} className="field text-start font-mono text-xs" placeholder="mobile-security" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="course-subtitle" className="mb-1 block text-xs text-muted-foreground">العنوان الفرعي</label>
            <input id="course-subtitle" value={courseForm.subtitle} onChange={(e) => setCourseForm({ ...courseForm, subtitle: e.target.value })} className="field" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="course-description" className="mb-1 block text-xs text-muted-foreground">الوصف</label>
            <textarea id="course-description" rows={2} value={courseForm.description} onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })} className="field resize-y" />
          </div>
          <div>
            <label htmlFor="course-level" className="mb-1 block text-xs text-muted-foreground">المستوى</label>
            <select id="course-level" value={courseForm.level} onChange={(e) => setCourseForm({ ...courseForm, level: e.target.value })} className="field">
              {Object.entries(LEVEL_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="course-icon" className="mb-1 block text-xs text-muted-foreground">الأيقونة</label>
            <select id="course-icon" value={courseForm.icon} onChange={(e) => setCourseForm({ ...courseForm, icon: e.target.value })} className="field">
              {['shield', 'users', 'newspaper', 'bot', 'lock', 'shield-check'].map((icon) => (
                <option key={icon} value={icon}>{icon}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="course-accent" className="mb-1 block text-xs text-muted-foreground">اللون المميز</label>
            <select id="course-accent" value={courseForm.accent} onChange={(e) => setCourseForm({ ...courseForm, accent: e.target.value })} className="field">
              {['cyan', 'blue', 'violet', 'magenta'].map((accent) => (
                <option key={accent} value={accent}>{accent}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="course-order" className="mb-1 block text-xs text-muted-foreground">الترتيب</label>
            <input id="course-order" type="number" min={0} value={courseForm.order_index} onChange={(e) => setCourseForm({ ...courseForm, order_index: e.target.value })} className="field" />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" disabled={busy} className="brand-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#04121f] disabled:opacity-50">
              <Plus className="size-4" aria-hidden="true" /> {busy ? 'جارٍ الإنشاء…' : 'إنشاء المسار'}
            </button>
          </div>
        </form>
      </details>

      {courses.map((course) => {
        const courseLessons = lessons.filter((lesson) => lesson.course_id === course.id).sort((a, b) => a.order_index - b.order_index)
        return (
          <details key={course.id} className="card-surface p-5" open={courseLessons.length === 0}>
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold">
                <BookOpen className="size-4 text-primary" aria-hidden="true" /> {course.title}
                <span className="text-xs font-normal text-muted-foreground">({courseLessons.length} دروس · {course.published ? 'منشور' : 'مسودة'})</span>
              </span>
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault()
                  void deleteCourse(course)
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-verdict-critical/30 px-2.5 py-1 text-xs text-verdict-critical hover:bg-verdict-critical/10"
              >
                <Trash2 className="size-3.5" aria-hidden="true" /> حذف المسار
              </button>
            </summary>

            <div className="mt-4 space-y-3">
              {courseLessons.map((lesson) => (
                <LessonEditor
                  key={lesson.id}
                  courseId={course.id}
                  lesson={lesson}
                  questions={questions.filter((question) => question.lesson_id === lesson.id).sort((a, b) => a.order_index - b.order_index)}
                  onLessonChange={(next) => setLessons((prev) => (next ? prev.map((item) => (item.id === next.id ? next : item)) : prev.filter((item) => item.id !== lesson.id)))}
                  onQuestionsChange={(updater) => setQuestions((prev) => updater(prev))}
                  onMessage={setMessage}
                  onError={setError}
                />
              ))}

              <LessonEditor
                courseId={course.id}
                lesson={null}
                nextOrder={courseLessons.length + 1}
                questions={[]}
                onLessonChange={(next) => {
                  if (next) setLessons((prev) => [...prev, next])
                }}
                onQuestionsChange={(updater) => setQuestions((prev) => updater(prev))}
                onMessage={setMessage}
                onError={setError}
              />
            </div>
          </details>
        )
      })}
    </div>
  )
}

function LessonEditor({
  courseId,
  lesson,
  nextOrder,
  questions,
  onLessonChange,
  onQuestionsChange,
  onMessage,
  onError,
}: {
  courseId: string
  lesson: LessonRow | null
  nextOrder?: number
  questions: QuizQuestionRow[]
  onLessonChange: (next: LessonRow | null) => void
  onQuestionsChange: (updater: (prev: QuizQuestionRow[]) => QuizQuestionRow[]) => void
  onMessage: (message: string) => void
  onError: (message: string) => void
}) {
  const isNew = !lesson
  const [open, setOpen] = useState(isNew)
  const [form, setForm] = useState({
    title: lesson?.title ?? '',
    slug: lesson?.slug ?? '',
    summary: lesson?.summary ?? '',
    content: lesson?.content ?? '',
    duration_minutes: String(lesson?.duration_minutes ?? 5),
    order_index: String(lesson?.order_index ?? nextOrder ?? 1),
    published: lesson?.published ?? true,
  })
  const [busy, setBusy] = useState(false)
  const [questionForm, setQuestionForm] = useState({ question: '', options: ['', '', '', ''], correct: '0', explanation: '' })

  async function saveLesson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onError('')
    onMessage('')
    const slug = slugify(form.slug || form.title)
    if (!slug || form.title.trim().length < 3 || form.content.trim().length < 20) {
      onError('أدخل عنوانًا صحيحًا ومحتوى للدرس (20 حرفًا على الأقل).')
      return
    }
    setBusy(true)
    const supabase = createClient()
    const payload = {
      course_id: courseId,
      slug,
      title: form.title.trim().slice(0, 160),
      summary: form.summary.trim().slice(0, 300) || null,
      content: form.content.trim(),
      duration_minutes: Math.max(1, Number(form.duration_minutes) || 5),
      order_index: Number(form.order_index) || 0,
      published: form.published,
    }
    if (isNew) {
      const { data, error } = await supabase.from('academy_lessons').insert(payload).select('*').single()
      setBusy(false)
      if (error || !data) {
        onError(error?.code === '23505' ? 'يوجد درس بنفس المعرّف في هذا المسار.' : 'تعذر إنشاء الدرس.')
        return
      }
      onLessonChange(data as LessonRow)
      setForm({ title: '', slug: '', summary: '', content: '', duration_minutes: '5', order_index: String((Number(nextOrder) || 1) + 1), published: true })
      setOpen(false)
      onMessage('تمت إضافة الدرس')
    } else {
      const { data, error } = await supabase.from('academy_lessons').update(payload).eq('id', lesson.id).select('*').single()
      setBusy(false)
      if (error || !data) {
        onError('تعذر حفظ الدرس.')
        return
      }
      onLessonChange(data as LessonRow)
      onMessage('تم حفظ الدرس')
    }
  }

  async function deleteLesson() {
    if (!lesson) return
    if (!window.confirm(`حذف درس «${lesson.title}» مع أسئلته؟`)) return
    const supabase = createClient()
    const { error } = await supabase.from('academy_lessons').delete().eq('id', lesson.id)
    if (error) {
      onError('تعذر حذف الدرس.')
      return
    }
    onQuestionsChange((prev) => prev.filter((question) => question.lesson_id !== lesson.id))
    onLessonChange(null)
    onMessage('تم حذف الدرس')
  }

  async function addQuestion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!lesson) return
    onError('')
    onMessage('')
    const options = questionForm.options.map((option) => option.trim()).filter(Boolean)
    if (questionForm.question.trim().length < 5 || options.length < 2 || questionForm.explanation.trim().length < 5) {
      onError('أكمل نص السؤال والخيارات (خياران على الأقل) والتوضيح.')
      return
    }
    const correct = Math.min(Number(questionForm.correct) || 0, options.length - 1)
    setBusy(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('quiz_questions')
      .insert({
        course_id: courseId,
        lesson_id: lesson.id,
        question: questionForm.question.trim().slice(0, 500),
        options,
        correct_index: correct,
        explanation: questionForm.explanation.trim().slice(0, 1000),
        order_index: questions.length + 1,
      })
      .select('id, course_id, lesson_id, question, options, correct_index, explanation, order_index')
      .single()
    setBusy(false)
    if (error || !data) {
      onError('تعذر إضافة السؤال.')
      return
    }
    onQuestionsChange((prev) => [...prev, data as QuizQuestionRow])
    setQuestionForm({ question: '', options: ['', '', '', ''], correct: '0', explanation: '' })
    onMessage('تمت إضافة السؤال')
  }

  async function deleteQuestion(id: string) {
    const supabase = createClient()
    const { error } = await supabase.from('quiz_questions').delete().eq('id', id)
    if (error) {
      onError('تعذر حذف السؤال.')
      return
    }
    onQuestionsChange((prev) => prev.filter((question) => question.id !== id))
    onMessage('تم حذف السؤال')
  }

  return (
    <div className={`rounded-2xl border p-4 ${isNew ? 'border-dashed border-border' : 'border-border bg-surface-1/40'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setOpen((prev) => !prev)} className="text-start text-sm font-medium">
          {isNew ? '+ إضافة درس جديد لهذا المسار' : `${lesson.order_index}. ${lesson.title}${lesson.published ? '' : ' (مسودة)'}`}
        </button>
        {!isNew && (
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen((prev) => !prev)} className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">
              {open ? 'إغلاق' : 'تحرير'}
            </button>
            <button type="button" onClick={() => void deleteLesson()} className="inline-flex items-center gap-1 rounded-lg border border-verdict-critical/30 px-2.5 py-1 text-xs text-verdict-critical hover:bg-verdict-critical/10">
              <Trash2 className="size-3.5" aria-hidden="true" /> حذف
            </button>
          </div>
        )}
      </div>

      {open && (
        <form onSubmit={saveLesson} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-muted-foreground">عنوان الدرس</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="field" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">المعرّف (slug)</label>
              <input dir="ltr" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="field text-start font-mono text-xs" placeholder="lesson-slug" />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs text-muted-foreground">ملخص قصير</label>
              <input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="field" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">المدة (دقيقة)</label>
              <input type="number" min={1} max={120} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} className="field" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">الترتيب</label>
              <input type="number" min={0} value={form.order_index} onChange={(e) => setForm({ ...form, order_index: e.target.value })} className="field" />
            </div>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="size-4 accent-[#00d5ff]" />
              منشور
            </label>
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">المحتوى (يدعم # عناوين، - نقاط، **عريض**)</label>
            <textarea rows={7} required value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="field resize-y font-mono text-xs leading-relaxed" />
          </div>
          <button type="submit" disabled={busy} className="brand-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-[#04121f] disabled:opacity-50">
            <Save className="size-4" aria-hidden="true" /> {busy ? 'جارٍ الحفظ…' : isNew ? 'إضافة الدرس' : 'حفظ التعديلات'}
          </button>
        </form>
      )}

      {lesson && open && (
        <div className="mt-5 border-t border-border/70 pt-4">
          <h4 className="mb-2 text-xs font-semibold text-muted-foreground">أسئلة اختبار الدرس ({questions.length})</h4>
          {questions.length > 0 && (
            <ul className="mb-3 space-y-2">
              {questions.map((question) => (
                <li key={question.id} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background/40 px-3 py-2 text-xs">
                  <span className="min-w-0">
                    <span className="block font-medium text-foreground">{question.question}</span>
                    <span className="mt-0.5 block text-muted-foreground">
                      الإجابة الصحيحة: {question.options[question.correct_index]}
                    </span>
                  </span>
                  <button type="button" onClick={() => void deleteQuestion(question.id)} className="shrink-0 text-verdict-critical hover:underline">
                    حذف
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={addQuestion} className="space-y-2 rounded-xl border border-dashed border-border p-3">
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">نص السؤال الجديد</label>
              <input value={questionForm.question} onChange={(e) => setQuestionForm({ ...questionForm, question: e.target.value })} className="field h-9" />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {questionForm.options.map((option, index) => (
                <div key={index}>
                  <label className="mb-1 block text-[11px] text-muted-foreground">الخيار {index + 1}</label>
                  <input
                    value={option}
                    onChange={(e) => {
                      const options = [...questionForm.options]
                      options[index] = e.target.value
                      setQuestionForm({ ...questionForm, options })
                    }}
                    className="field h-9"
                  />
                </div>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-[160px_1fr_auto] sm:items-end">
              <div>
                <label className="mb-1 block text-[11px] text-muted-foreground">الإجابة الصحيحة</label>
                <select value={questionForm.correct} onChange={(e) => setQuestionForm({ ...questionForm, correct: e.target.value })} className="field h-9">
                  {questionForm.options.map((_, index) => (
                    <option key={index} value={String(index)}>الخيار {index + 1}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-muted-foreground">التوضيح</label>
                <input value={questionForm.explanation} onChange={(e) => setQuestionForm({ ...questionForm, explanation: e.target.value })} className="field h-9" />
              </div>
              <button type="submit" disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-3 text-xs font-medium text-primary disabled:opacity-50">
                <Plus className="size-3.5" aria-hidden="true" /> إضافة السؤال
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
