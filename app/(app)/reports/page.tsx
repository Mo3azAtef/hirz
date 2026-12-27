import { FileText } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import {
  ReportsCenter,
  type AttemptRow,
  type AssessmentRow,
  type FactCheckRow,
  type GameScoreReportRow,
  type IncidentRow,
  type PhishingRunRow,
  type ThreatReportRow,
  type WellbeingRow,
} from '@/components/reports/reports-center'
import { requireUser } from '@/lib/auth'
import { INCIDENT_TYPES } from '@/lib/incidents'
import { createClient } from '@/lib/supabase/server'
import type { ScanRecord } from '@/lib/types'

export const metadata = { title: 'التقارير وسجل النشاط' }

export default async function ReportsPage() {
  const { user } = await requireUser('/reports')
  const supabase = await createClient()

  const [
    scansResult,
    factResult,
    reportsResult,
    attemptsResult,
    progressResult,
    assessmentsResult,
    wellbeingResult,
    incidentsResult,
    phishingResult,
    gameScoresResult,
  ] = await Promise.all([
      supabase
        .from('scan_history')
        .select('id, user_id, type, target, target_detail, verdict, severity, source, summary, created_at')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('fact_checks')
        .select('id, input_kind, input_excerpt, verdict, confidence, report, sources, provider, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('threat_reports')
        .select('id, report_type, target, details, status, admin_notes, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('quiz_attempts')
        .select('id, lesson_id, score, total, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase.from('lesson_progress').select('id', { count: 'exact', head: true }),
      supabase
        .from('security_assessments')
        .select('id, kind, score, max_score, band, findings, created_at')
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('wellbeing_logs')
        .select('id, kind, minutes, occurred_on, label')
        .order('occurred_on', { ascending: false })
        .limit(100),
      supabase
        .from('incident_reports')
        .select('id, incident_type, notes, steps_completed, created_at')
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('phishing_sim_runs')
        .select('id, score, total, best_streak, created_at')
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('game_scores')
        .select('id, score, best_combo, duration_seconds, created_at')
        .order('created_at', { ascending: false })
        .limit(30),
    ])

  const attemptRows = (attemptsResult.data as { id: string; lesson_id: string | null; score: number; total: number; created_at: string }[] | null) ?? []
  const lessonIds = Array.from(new Set(attemptRows.map((row) => row.lesson_id).filter((id): id is string => Boolean(id))))

  let lessonTitles = new Map<string, string>()
  if (lessonIds.length > 0) {
    const { data: lessons } = await supabase.from('academy_lessons').select('id, title').in('id', lessonIds)
    lessonTitles = new Map(((lessons as { id: string; title: string }[] | null) ?? []).map((lesson) => [lesson.id, lesson.title]))
  }

  const attempts: AttemptRow[] = attemptRows.map((row) => ({
    id: row.id,
    lesson_title: row.lesson_id ? lessonTitles.get(row.lesson_id) ?? null : null,
    score: row.score,
    total: row.total,
    created_at: row.created_at,
  }))

  const incidentTitles: Record<string, string> = Object.fromEntries(INCIDENT_TYPES.map((item) => [item.slug, item.title]))

  return (
    <div>
      <PageHeader
        icon={FileText}
        eyebrow="مركز التقارير وسجل النشاط"
        title="تقاريرك وسجل نشاطك"
        description={`كل ما أجريته في حِرْز محفوظ هنا تحت حسابك (${user.email ?? ''}): الفحوصات، نتائج التحقق، البلاغات، تقدم الأكاديمية، جولات محاكي التصيد، نتائج لعبة حارس البيانات، الرفاه الرقمي، التقييمات، وحالات الحوادث. ابحث وفلتر واحذف ما تريد.`}
      />
      <ReportsCenter
        scans={(scansResult.data as ScanRecord[] | null) ?? []}
        factChecks={(factResult.data as unknown as FactCheckRow[] | null) ?? []}
        threatReports={(reportsResult.data as ThreatReportRow[] | null) ?? []}
        attempts={attempts}
        progressCount={progressResult.count ?? 0}
        assessments={(assessmentsResult.data as unknown as AssessmentRow[] | null) ?? []}
        wellbeing={(wellbeingResult.data as WellbeingRow[] | null) ?? []}
        incidents={(incidentsResult.data as unknown as IncidentRow[] | null) ?? []}
        incidentTitles={incidentTitles}
        phishingRuns={(phishingResult.data as PhishingRunRow[] | null) ?? []}
        gameScores={(gameScoresResult.data as GameScoreReportRow[] | null) ?? []}
      />
    </div>
  )
}
