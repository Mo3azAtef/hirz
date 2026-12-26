import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Award, BookOpen, CheckCircle2, Clock, GraduationCap, PlayCircle } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { ACCENTS, COURSE_ICONS, LEVEL_LABELS, type CourseRow, type LessonRow } from '@/lib/academy'
import { getCurrentUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const supabase = await createClient()
  const { data } = await supabase.from('academy_courses').select('title').eq('slug', slug).maybeSingle()
  return { title: data?.title ? `${data.title} — الأكاديمية` : 'المسار التعليمي' }
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const user = await getCurrentUser()
  const supabase = await createClient()

  const { data: courseData } = await supabase
    .from('academy_courses')
    .select('id, slug, title, subtitle, description, level, accent, icon, order_index, published')
    .eq('slug', slug)
    .maybeSingle()

  const course = courseData as CourseRow | null
  if (!course || !course.published) notFound()

  const { data: lessonsData } = await supabase
    .from('academy_lessons')
    .select('id, course_id, slug, title, summary, content, duration_minutes, order_index, published')
    .eq('course_id', course.id)
    .eq('published', true)
    .order('order_index', { ascending: true })

  const lessons = (lessonsData as LessonRow[] | null) ?? []

  let completedIds = new Set<string>()
  let attempts: { id: string; score: number; total: number; lesson_id: string | null; created_at: string }[] = []
  if (user) {
    const [progressResult, attemptsResult] = await Promise.all([
      supabase.from('lesson_progress').select('lesson_id').eq('course_id', course.id),
      supabase
        .from('quiz_attempts')
        .select('id, score, total, lesson_id, created_at')
        .eq('course_id', course.id)
        .order('created_at', { ascending: false })
        .limit(5),
    ])
    completedIds = new Set(((progressResult.data as { lesson_id: string }[] | null) ?? []).map((row) => row.lesson_id))
    attempts = (attemptsResult.data as typeof attempts | null) ?? []
  }

  const Icon = COURSE_ICONS[course.icon] ?? GraduationCap
  const accent = ACCENTS[course.accent] ?? ACCENTS.cyan
  const done = lessons.filter((lesson) => completedIds.has(lesson.id)).length
  const percent = lessons.length ? Math.round((done / lessons.length) * 100) : 0
  const complete = lessons.length > 0 && done === lessons.length
  const nextLesson = lessons.find((lesson) => !completedIds.has(lesson.id)) ?? lessons[0]
  const totalMinutes = lessons.reduce((sum, lesson) => sum + lesson.duration_minutes, 0)

  return (
    <div>
      <PageHeader
        backHref="/academy"
        backLabel="كل المسارات"
        icon={Icon}
        eyebrow={`مسار ${LEVEL_LABELS[course.level] ?? course.level}`}
        title={course.title}
        description={course.description ?? undefined}
      />

      <section className="card-surface mb-6 flex flex-wrap items-center justify-between gap-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <span className="inline-flex items-center gap-2 text-muted-foreground">
            <BookOpen className="size-4 text-primary" aria-hidden="true" /> {lessons.length} دروس
          </span>
          <span className="inline-flex items-center gap-2 text-muted-foreground">
            <Clock className="size-4 text-primary" aria-hidden="true" /> {totalMinutes} دقيقة
          </span>
          {complete && (
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${accent.badge}`}>
              <Award className="size-4" aria-hidden="true" /> شارة إتمام المسار
            </span>
          )}
        </div>
        <div className="flex w-full items-center gap-4 sm:w-auto sm:min-w-64">
          <div className="flex-1">
            <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
              <span>{user ? `أكملت ${done} من ${lessons.length}` : 'تقدمك يظهر بعد تسجيل الدخول'}</span>
              {user && <span>{percent}%</span>}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className={`h-full rounded-full ${accent.bar}`} style={{ width: `${user ? percent : 0}%` }} />
            </div>
          </div>
        </div>
      </section>

      {nextLesson && (
        <Link
          href={`/academy/${course.slug}/${nextLesson.slug}`}
          className="brand-gradient mb-6 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-[#04121f] transition-opacity hover:opacity-90"
        >
          <PlayCircle className="size-5" aria-hidden="true" />
          {done > 0 ? 'متابعة المسار' : 'ابدأ الدرس الأول'}: {nextLesson.title}
        </Link>
      )}

      <h2 className="mb-3 text-lg font-bold">الدروس بالترتيب المقترح</h2>
      <ol className="space-y-3">
        {lessons.map((lesson, index) => {
          const isDone = completedIds.has(lesson.id)
          return (
            <li key={lesson.id}>
              <Link
                href={`/academy/${course.slug}/${lesson.slug}`}
                className={`group card-surface flex items-start gap-4 p-4 transition-all hover:border-primary/35 hover:bg-surface-2/60 ${
                  isDone ? 'border-verdict-safe/25' : ''
                }`}
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl border text-sm font-bold ${
                    isDone
                      ? 'border-verdict-safe/40 bg-verdict-safe/10 text-verdict-safe'
                      : 'border-border bg-surface-1/70 text-muted-foreground'
                  }`}
                >
                  {isDone ? <CheckCircle2 className="size-5" aria-hidden="true" /> : index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-foreground">{lesson.title}</h3>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="size-3" aria-hidden="true" /> {lesson.duration_minutes} دقائق
                    </span>
                    {isDone && <span className="text-[11px] font-medium text-verdict-safe">مكتمل</span>}
                  </div>
                  {lesson.summary && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{lesson.summary}</p>}
                </div>
                <ArrowLeft className="mt-2 size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
              </Link>
            </li>
          )
        })}
      </ol>

      {user && attempts.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">آخر نتائج الاختبارات في هذا المسار</h2>
          <ul className="card-surface divide-y divide-border">
            {attempts.map((attempt) => {
              const lesson = lessons.find((item) => item.id === attempt.lesson_id)
              const percentScore = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0
              return (
                <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <span className="text-muted-foreground">{lesson?.title ?? 'اختبار الدرس'}</span>
                  <span className="flex items-center gap-3">
                    <span className={percentScore >= 50 ? 'text-verdict-safe' : 'text-verdict-critical'}>
                      {attempt.score} / {attempt.total}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(attempt.created_at).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' })}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
