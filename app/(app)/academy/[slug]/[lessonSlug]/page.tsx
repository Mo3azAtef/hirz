import { notFound } from 'next/navigation'
import { Clock, GraduationCap } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { LessonView } from '@/components/academy/lesson-view'
import type { CourseRow, LessonRow, QuizQuestionRow } from '@/lib/academy'
import { getCurrentUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata({ params }: { params: Promise<{ slug: string; lessonSlug: string }> }) {
  const { slug, lessonSlug } = await params
  const supabase = await createClient()
  const { data } = await supabase
    .from('academy_lessons')
    .select('title, academy_courses!inner(slug)')
    .eq('slug', lessonSlug)
    .eq('academy_courses.slug', slug)
    .maybeSingle()
  return { title: data?.title ? `${data.title} — الأكاديمية` : 'الدرس' }
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string; lessonSlug: string }> }) {
  const { slug, lessonSlug } = await params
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
  const index = lessons.findIndex((lesson) => lesson.slug === lessonSlug)
  const lesson = index >= 0 ? lessons[index] : null
  if (!lesson) notFound()

  const [questionsResult, completedResult] = await Promise.all([
    supabase
      .from('quiz_questions')
      .select('id, course_id, lesson_id, question, options, correct_index, explanation, order_index')
      .eq('lesson_id', lesson.id)
      .order('order_index', { ascending: true }),
    user
      ? supabase.from('lesson_progress').select('lesson_id').eq('lesson_id', lesson.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const questions = (questionsResult.data as QuizQuestionRow[] | null) ?? []
  const completed = Boolean(completedResult.data)
  const prevLesson = index > 0 ? lessons[index - 1] : null
  const nextLesson = index < lessons.length - 1 ? lessons[index + 1] : null

  return (
    <div>
      <PageHeader
        backHref={`/academy/${course.slug}`}
        backLabel={course.title}
        icon={GraduationCap}
        eyebrow={`الدرس ${index + 1} من ${lessons.length}`}
        title={lesson.title}
        description={lesson.summary ?? undefined}
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-1/60 px-3 py-2 text-xs text-muted-foreground">
            <Clock className="size-3.5" aria-hidden="true" /> {lesson.duration_minutes} دقائق قراءة
          </span>
        }
      />
      <LessonView
        course={{ id: course.id, slug: course.slug, title: course.title }}
        lesson={{
          id: lesson.id,
          slug: lesson.slug,
          title: lesson.title,
          summary: lesson.summary,
          content: lesson.content,
          duration_minutes: lesson.duration_minutes,
          order_index: lesson.order_index,
        }}
        questions={questions}
        completed={completed}
        signedIn={Boolean(user)}
        prevLesson={prevLesson ? { slug: prevLesson.slug, title: prevLesson.title } : null}
        nextLesson={nextLesson ? { slug: nextLesson.slug, title: nextLesson.title } : null}
      />
    </div>
  )
}
