import { GraduationCap } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { AcademyManager } from '@/components/admin/academy-manager'
import type { CourseRow, LessonRow, QuizQuestionRow } from '@/lib/academy'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'إدارة الأكاديمية' }

export default async function AdminAcademyPage() {
  const supabase = await createClient()
  const [coursesResult, lessonsResult, questionsResult] = await Promise.all([
    supabase
      .from('academy_courses')
      .select('id, slug, title, subtitle, description, level, accent, icon, order_index, published')
      .order('order_index', { ascending: true }),
    supabase
      .from('academy_lessons')
      .select('id, course_id, slug, title, summary, content, duration_minutes, order_index, published')
      .order('order_index', { ascending: true }),
    supabase
      .from('quiz_questions')
      .select('id, course_id, lesson_id, question, options, correct_index, explanation, order_index')
      .order('order_index', { ascending: true }),
  ])

  return (
    <div>
      <PageHeader
        icon={GraduationCap}
        eyebrow="إدارة الأكاديمية"
        title="المسارات والدروس والأسئلة"
        description="أنشئ مسارات تعليمية، أضف الدروس وحرّر محتواها (يدعم عناوين # وقوائم - ونصوص عريضة **)، وأنشئ أسئلة الاختبارات وخياراتها وتوضيح الإجابات. تُطبَّق سياسات RLS على كل عمليات الكتابة."
      />
      <AcademyManager
        courses={(coursesResult.data as CourseRow[] | null) ?? []}
        lessons={(lessonsResult.data as LessonRow[] | null) ?? []}
        questions={(questionsResult.data as QuizQuestionRow[] | null) ?? []}
      />
    </div>
  )
}
