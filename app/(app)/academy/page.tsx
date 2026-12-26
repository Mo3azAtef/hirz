import Link from 'next/link'
import { ArrowLeft, Award, BookOpen, Clock, GraduationCap, Sparkles, Trophy } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { ACCENTS, COURSE_ICONS, LEVEL_LABELS, type CourseRow, type LessonRow } from '@/lib/academy'
import { getCurrentUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'أكاديمية المواطنة الرقمية' }

export default async function AcademyPage() {
  const user = await getCurrentUser()
  const supabase = await createClient()

  const [coursesResult, lessonsResult] = await Promise.all([
    supabase
      .from('academy_courses')
      .select('id, slug, title, subtitle, description, level, accent, icon, order_index, published')
      .eq('published', true)
      .order('order_index', { ascending: true }),
    supabase.from('academy_lessons').select('id, course_id, duration_minutes, order_index').eq('published', true),
  ])

  const courses = (coursesResult.data as CourseRow[] | null) ?? []
  const lessons = (lessonsResult.data as Pick<LessonRow, 'id' | 'course_id' | 'duration_minutes' | 'order_index'>[] | null) ?? []

  let completedLessonIds = new Set<string>()
  if (user) {
    const { data: progress } = await supabase.from('lesson_progress').select('lesson_id')
    completedLessonIds = new Set(((progress as { lesson_id: string }[] | null) ?? []).map((row) => row.lesson_id))
  }

  const lessonsByCourse = new Map<string, typeof lessons>()
  for (const lesson of lessons) {
    const list = lessonsByCourse.get(lesson.course_id) ?? []
    list.push(lesson)
    lessonsByCourse.set(lesson.course_id, list)
  }

  const totalLessons = lessons.length
  const totalCompleted = lessons.filter((lesson) => completedLessonIds.has(lesson.id)).length
  const badgesEarned = courses.filter((course) => {
    const courseLessons = lessonsByCourse.get(course.id) ?? []
    return courseLessons.length > 0 && courseLessons.every((lesson) => completedLessonIds.has(lesson.id))
  }).length

  return (
    <div>
      <PageHeader
        icon={GraduationCap}
        eyebrow="HIRZ Cyber Academy"
        title="أكاديمية المواطنة الرقمية"
        description="ستة مسارات تعليمية تفاعلية في الأمن السيبراني والمواطنة الرقمية والتحقق من المعلومات والذكاء الاصطناعي المسؤول والخصوصية والسلامة الرقمية. كل درس ينتهي باختبار قصير مع توضيح للإجابات، وتُحفظ نتائجك وشاراتك في حسابك."
      />

      {user && totalLessons > 0 && (
        <section className="card-surface mb-7 flex flex-wrap items-center gap-6 p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
              <BookOpen className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">دروس مكتملة</p>
              <p className="text-xl font-bold">
                {totalCompleted} <span className="text-sm font-normal text-muted-foreground">من {totalLessons}</span>
              </p>
            </div>
          </div>
          <div className="min-w-40 flex-1">
            <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
              <span>التقدم الكلي</span>
              <span>{Math.round((totalCompleted / totalLessons) * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full brand-gradient" style={{ width: `${(totalCompleted / totalLessons) * 100}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl border border-verdict-medium/30 bg-verdict-medium/10 text-verdict-medium">
              <Award className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">شارات المسارات</p>
              <p className="text-xl font-bold">
                {badgesEarned} <span className="text-sm font-normal text-muted-foreground">من {courses.length}</span>
              </p>
            </div>
          </div>
        </section>
      )}

      {!user && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/[0.06] p-4 text-sm">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-muted-foreground">
            يمكنك قراءة كل الدروس وحل الاختبارات كزائر، لكن التقدم والنتائج والشارات تُحفظ فقط بعد{' '}
            <Link href="/auth/login?next=/academy" className="text-primary hover:underline">
              تسجيل الدخول
            </Link>
            .
          </p>
        </div>
      )}

      {courses.length === 0 && (
        <div className="card-surface p-8 text-center text-sm text-muted-foreground">
          لم تُنشر مسارات الأكاديمية بعد. شغّل سكربت البذر (scripts/seed.mjs) أو أضف المسارات من لوحة الإدارة.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {courses.map((course) => {
          const Icon = COURSE_ICONS[course.icon] ?? GraduationCap
          const accent = ACCENTS[course.accent] ?? ACCENTS.cyan
          const courseLessons = (lessonsByCourse.get(course.id) ?? []).sort((a, b) => a.order_index - b.order_index)
          const done = courseLessons.filter((lesson) => completedLessonIds.has(lesson.id)).length
          const percent = courseLessons.length ? Math.round((done / courseLessons.length) * 100) : 0
          const complete = courseLessons.length > 0 && done === courseLessons.length
          const minutes = courseLessons.reduce((sum, lesson) => sum + (lesson.duration_minutes || 0), 0)

          return (
            <Link
              key={course.id}
              href={`/academy/${course.slug}`}
              className="group card-surface flex flex-col gap-4 p-5 transition-all hover:border-primary/35 hover:bg-surface-2/70"
            >
              <div className="flex items-start justify-between gap-3">
                <span className={`flex size-12 items-center justify-center rounded-2xl border ${accent.icon}`}>
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${accent.badge}`}>
                  {LEVEL_LABELS[course.level] ?? course.level}
                </span>
              </div>
              <div className="flex-1">
                <h2 className="text-base font-bold">{course.title}</h2>
                {course.subtitle && <p className="mt-1 text-sm text-muted-foreground">{course.subtitle}</p>}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="size-3.5" aria-hidden="true" /> {courseLessons.length} دروس
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" aria-hidden="true" /> {minutes} دقيقة
                </span>
                {complete && (
                  <span className="inline-flex items-center gap-1 text-verdict-safe">
                    <Trophy className="size-3.5" aria-hidden="true" /> شارة مكتملة
                  </span>
                )}
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                  <span>{user ? `أكملت ${done} من ${courseLessons.length}` : 'ابدأ المسار'}</span>
                  {user && <span>{percent}%</span>}
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className={`h-full rounded-full ${accent.bar}`} style={{ width: `${user ? percent : 0}%` }} />
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                فتح المسار <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
