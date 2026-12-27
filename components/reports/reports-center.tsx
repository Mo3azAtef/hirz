'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ExternalLink,
  FileText,
  Filter,
  Fish,
  Flag,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  ListChecks,
  Printer,
  Search,
  ShieldCheck,
  Siren,
  Trash2,
} from 'lucide-react'
import { PrintButton } from '@/components/ui-kit'
import { SeverityBadge, VerdictPill } from '@/components/verdict-badge'
import { createClient } from '@/lib/supabase/client'
import {
  REPORT_STATUS_LABELS,
  REPORT_TYPE_LABELS,
  SCAN_TYPE_LABELS,
  type ReportStatus,
  type ScanRecord,
  type ScanType,
  type Severity,
} from '@/lib/types'
import { verdictLabel, verdictTone } from '@/lib/verdict-labels'

export interface FactCheckRow {
  id: string
  input_kind: string
  input_excerpt: string
  verdict: string
  confidence: number
  report: { explanation?: string; claimSummary?: string } | null
  sources: { title?: string; url?: string }[] | null
  provider: string | null
  created_at: string
}

export interface ThreatReportRow {
  id: string
  report_type: string
  target: string
  details: string | null
  status: ReportStatus
  admin_notes: string | null
  created_at: string
}

export interface AttemptRow {
  id: string
  lesson_title: string | null
  score: number
  total: number
  created_at: string
}

export interface AssessmentRow {
  id: string
  kind: 'privacy' | 'security'
  score: number
  max_score: number
  band: string
  findings: { improvements?: { area: string; recommendation: string }[] } | null
  created_at: string
}

export interface WellbeingRow {
  id: string
  kind: 'usage' | 'focus'
  minutes: number
  occurred_on: string
  label: string | null
}

export interface IncidentRow {
  id: string
  incident_type: string
  notes: string | null
  steps_completed: string[] | null
  created_at: string
}

export interface PhishingRunRow {
  id: string
  score: number
  total: number
  best_streak: number
  created_at: string
}

export interface GameScoreReportRow {
  id: string
  score: number
  best_combo: number
  duration_seconds: number
  created_at: string
}

interface Props {
  scans: ScanRecord[]
  factChecks: FactCheckRow[]
  threatReports: ThreatReportRow[]
  attempts: AttemptRow[]
  progressCount: number
  assessments: AssessmentRow[]
  wellbeing: WellbeingRow[]
  incidents: IncidentRow[]
  incidentTitles: Record<string, string>
  phishingRuns: PhishingRunRow[]
  gameScores: GameScoreReportRow[]
}

type TabKey =
  | 'scans'
  | 'fact'
  | 'reports'
  | 'academy'
  | 'wellbeing'
  | 'assessments'
  | 'incidents'
  | 'phishing'
  | 'games'

const TABS: { key: TabKey; label: string; icon: typeof FileText }[] = [
  { key: 'scans', label: 'الفحوصات', icon: FileText },
  { key: 'fact', label: 'التحقق من المعلومات', icon: ListChecks },
  { key: 'reports', label: 'البلاغات', icon: Flag },
  { key: 'academy', label: 'الأكاديمية', icon: GraduationCap },
  { key: 'phishing', label: 'محاكي التصيد', icon: Fish },
  { key: 'games', label: 'الألعاب', icon: Gamepad2 },
  { key: 'wellbeing', label: 'الرفاه الرقمي', icon: HeartPulse },
  { key: 'assessments', label: 'التقييمات', icon: ShieldCheck },
  { key: 'incidents', label: 'الحوادث', icon: Siren },
]

const DELETABLE: Partial<Record<TabKey, string>> = {
  scans: 'scan_history',
  fact: 'fact_checks',
  wellbeing: 'wellbeing_logs',
  assessments: 'security_assessments',
  incidents: 'incident_reports',
  phishing: 'phishing_sim_runs',
  games: 'game_scores',
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' })
}

export function ReportsCenter(props: Props) {
  const [tab, setTab] = useState<TabKey>('scans')
  const [query, setQuery] = useState('')
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [scans, setScans] = useState(props.scans)
  const [factChecks, setFactChecks] = useState(props.factChecks)
  const [threatReports] = useState(props.threatReports)
  const [assessments, setAssessments] = useState(props.assessments)
  const [wellbeing, setWellbeing] = useState(props.wellbeing)
  const [incidents, setIncidents] = useState(props.incidents)
  const [phishingRuns, setPhishingRuns] = useState(props.phishingRuns)
  const [gameScores, setGameScores] = useState(props.gameScores)
  const [message, setMessage] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const counts: Record<TabKey, number> = {
    scans: scans.length,
    fact: factChecks.length,
    reports: threatReports.length,
    academy: props.attempts.length,
    wellbeing: wellbeing.length,
    assessments: assessments.length,
    incidents: incidents.length,
    phishing: phishingRuns.length,
    games: gameScores.length,
  }

  const normalizedQuery = query.trim().toLowerCase()

  async function removeRecord(table: string, id: string, onDone: () => void) {
    setBusyId(id)
    setMessage(null)
    try {
      const supabase = createClient()
      const { error } = await supabase.from(table).delete().eq('id', id)
      if (error) {
        setMessage('تعذر حذف السجل. قد تكون غير مسموح بها لهذا النوع من البيانات.')
        return
      }
      onDone()
      setMessage('تم حذف السجل')
    } catch {
      setMessage('تعذر حذف السجل. حاول مرة أخرى.')
    } finally {
      setBusyId(null)
    }
  }

  const filteredScans = useMemo(
    () =>
      scans.filter((scan) => {
        if (severityFilter !== 'all' && scan.severity !== severityFilter) return false
        if (!normalizedQuery) return true
        return `${scan.target} ${scan.verdict} ${scan.type}`.toLowerCase().includes(normalizedQuery)
      }),
    [scans, severityFilter, normalizedQuery],
  )

  const filteredFact = useMemo(
    () =>
      factChecks.filter((row) =>
        !normalizedQuery ? true : `${row.input_excerpt} ${row.verdict}`.toLowerCase().includes(normalizedQuery),
      ),
    [factChecks, normalizedQuery],
  )

  const filteredReports = useMemo(
    () =>
      threatReports.filter((row) =>
        !normalizedQuery ? true : `${row.target} ${row.details ?? ''} ${row.report_type}`.toLowerCase().includes(normalizedQuery),
      ),
    [threatReports, normalizedQuery],
  )

  return (
    <div className="space-y-5">
      <div className="card-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="أقسام السجل">
          {TABS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={tab === item.key}
                onClick={() => {
                  setTab(item.key)
                  setMessage(null)
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  tab === item.key
                    ? 'border-primary/45 bg-primary/12 text-primary'
                    : 'border-border bg-surface-1/50 text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {item.label}
                <span className="rounded-md bg-background/60 px-1.5 text-[10px]">{counts[item.key]}</span>
              </button>
            )
          })}
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="reports-search" className="sr-only">
              بحث في السجل
            </label>
            <input
              id="reports-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث في السجلات…"
              className="field h-10 ps-9"
            />
          </div>
          {tab === 'scans' && (
            <div className="flex items-center gap-2">
              <Filter className="size-4 text-muted-foreground" aria-hidden="true" />
              <label htmlFor="severity-filter" className="sr-only">
                تصفية حسب الخطورة
              </label>
              <select
                id="severity-filter"
                value={severityFilter}
                onChange={(event) => setSeverityFilter(event.target.value as 'all' | Severity)}
                className="field h-10 w-44"
              >
                <option value="all">كل مستويات الخطورة</option>
                <option value="critical">حرج</option>
                <option value="high">مرتفع</option>
                <option value="medium">متوسط</option>
                <option value="low">منخفض</option>
                <option value="none">لا يوجد</option>
                <option value="unknown">غير معروف</option>
              </select>
            </div>
          )}
          <PrintButton label="تصدير PDF (طباعة)" />
        </div>
        {message && <p className="mt-2 text-xs text-primary">{message}</p>}
      </div>

      {tab === 'scans' && (
        <section className="card-surface print-surface divide-y divide-border" aria-label="سجل الفحوصات">
          {filteredScans.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              لا توجد فحوصات مطابقة. ابدأ فحصًا من <Link href="/scan" className="text-primary hover:underline">مركز الفحص</Link>.
            </p>
          )}
          {filteredScans.map((scan) => {
            const summary = (scan.summary ?? {}) as { reasons?: string[]; recommendations?: string[] }
            return (
              <details key={scan.id} className="group px-4 py-3 sm:px-5">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" dir="auto">
                      {scan.target}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {SCAN_TYPE_LABELS[scan.type as ScanType] ?? scan.type} · {formatDate(scan.created_at)} ·{' '}
                      <span className={verdictTone(scan.severity)}>{verdictLabel(scan.verdict, scan.type as ScanType)}</span>
                    </p>
                  </div>
                  <SeverityBadge severity={scan.severity} />
                </summary>
                <div className="mt-3 space-y-3 border-t border-border/70 pt-3 text-sm">
                  {Array.isArray(summary.reasons) && summary.reasons.length > 0 && (
                    <div>
                      <p className="mb-1 text-xs font-semibold text-muted-foreground">الأسباب</p>
                      <ul className="list-disc space-y-1 ps-4 text-xs leading-relaxed text-muted-foreground">
                        {summary.reasons.slice(0, 8).map((reason, index) => (
                          <li key={index}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {Array.isArray(summary.recommendations) && summary.recommendations.length > 0 && (
                    <div>
                      <p className="mb-1 text-xs font-semibold text-muted-foreground">التوصيات</p>
                      <ul className="list-disc space-y-1 ps-4 text-xs leading-relaxed text-muted-foreground">
                        {summary.recommendations.slice(0, 5).map((item, index) => (
                          <li key={index}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="no-print flex justify-end">
                    <button
                      type="button"
                      disabled={busyId === scan.id}
                      onClick={() => void removeRecord('scan_history', scan.id, () => setScans((prev) => prev.filter((item) => item.id !== scan.id)))}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-verdict-critical/30 px-2.5 py-1.5 text-xs text-verdict-critical hover:bg-verdict-critical/10 disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" /> حذف السجل
                    </button>
                  </div>
                </div>
              </details>
            )
          })}
        </section>
      )}

      {tab === 'fact' && (
        <section className="card-surface print-surface divide-y divide-border" aria-label="سجل التحقق">
          {filteredFact.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">لا توجد نتائج تحقق محفوظة بعد.</p>
          )}
          {filteredFact.map((row) => (
            <details key={row.id} className="px-4 py-3 sm:px-5">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium">{row.input_excerpt}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDate(row.created_at)} · ثقة {row.confidence}%{row.provider ? ` · ${row.provider}` : ''}
                  </p>
                </div>
                <VerdictPill tone={row.verdict === 'true' ? 'safe' : ['false', 'misleading'].includes(row.verdict) ? 'danger' : 'neutral'}>
                  {verdictLabel(row.verdict)}
                </VerdictPill>
              </summary>
              <div className="mt-3 space-y-3 border-t border-border/70 pt-3 text-sm">
                {row.report?.explanation && (
                  <p className="text-xs leading-relaxed text-muted-foreground">{row.report.explanation.slice(0, 900)}</p>
                )}
                {Array.isArray(row.sources) && row.sources.length > 0 && (
                  <ul className="space-y-1">
                    {row.sources.slice(0, 6).map((source, index) =>
                      source.url ? (
                        <li key={index}>
                          <a href={source.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                            {source.title || source.url} <ExternalLink className="size-3" aria-hidden="true" />
                          </a>
                        </li>
                      ) : null,
                    )}
                  </ul>
                )}
                <div className="no-print flex justify-end">
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    onClick={() => void removeRecord('fact_checks', row.id, () => setFactChecks((prev) => prev.filter((item) => item.id !== row.id)))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-verdict-critical/30 px-2.5 py-1.5 text-xs text-verdict-critical hover:bg-verdict-critical/10 disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" /> حذف السجل
                  </button>
                </div>
              </div>
            </details>
          ))}
        </section>
      )}

      {tab === 'reports' && (
        <section className="card-surface print-surface divide-y divide-border" aria-label="سجل البلاغات">
          {filteredReports.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              لم ترسل أي بلاغات بعد. أرسل بلاغًا من <Link href="/report" className="text-primary hover:underline">مركز الإبلاغ</Link>.
            </p>
          )}
          {filteredReports.map((row) => (
            <div key={row.id} className="px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">{REPORT_TYPE_LABELS[row.report_type] ?? row.report_type}</p>
                <VerdictPill tone={row.status === 'verified' ? 'safe' : row.status === 'rejected' ? 'danger' : 'primary'}>
                  {REPORT_STATUS_LABELS[row.status] ?? row.status}
                </VerdictPill>
              </div>
              <p className="mt-1 break-all text-xs text-muted-foreground" dir="auto">
                {row.target}
              </p>
              {row.details && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{row.details}</p>}
              {row.admin_notes && (
                <p className="mt-2 rounded-lg border border-border bg-surface-1/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">ملاحظة فريق المراجعة: </span>
                  {row.admin_notes}
                </p>
              )}
              <p className="mt-1.5 text-[11px] text-muted-foreground">{formatDate(row.created_at)}</p>
            </div>
          ))}
        </section>
      )}

      {tab === 'academy' && (
        <section className="card-surface print-surface p-5" aria-label="سجل الأكاديمية">
          <p className="mb-4 text-sm text-muted-foreground">
            دروس أكملتها: <span className="font-bold text-foreground">{props.progressCount}</span>
          </p>
          {props.attempts.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground">
              لا توجد محاولات اختبار بعد. ابدأ من <Link href="/academy" className="text-primary hover:underline">الأكاديمية</Link>.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {props.attempts
                .filter((attempt) => !normalizedQuery || (attempt.lesson_title ?? '').toLowerCase().includes(normalizedQuery))
                .map((attempt) => (
                  <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <span>{attempt.lesson_title ?? 'اختبار درس'}</span>
                    <span className="flex items-center gap-3 text-xs">
                      <span className={attempt.total && attempt.score / attempt.total >= 0.5 ? 'text-verdict-safe' : 'text-verdict-critical'}>
                        {attempt.score} / {attempt.total}
                      </span>
                      <span className="text-muted-foreground">{formatDate(attempt.created_at)}</span>
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}

      {tab === 'wellbeing' && (
        <section className="card-surface print-surface divide-y divide-border" aria-label="سجل الرفاه الرقمي">
          {wellbeing.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">لا توجد سجلات رفاه رقمي بعد.</p>}
          {wellbeing
            .filter((row) => !normalizedQuery || `${row.label ?? ''} ${row.kind}`.toLowerCase().includes(normalizedQuery))
            .map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                <div>
                  <p className="text-sm">
                    {row.kind === 'usage' ? 'استخدام' : 'تركيز'}: {row.minutes} دقيقة
                    {row.label ? ` · ${row.label}` : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">{row.occurred_on}</p>
                </div>
                <button
                  type="button"
                  disabled={busyId === row.id}
                  onClick={() => void removeRecord('wellbeing_logs', row.id, () => setWellbeing((prev) => prev.filter((item) => item.id !== row.id)))}
                  className="no-print inline-flex items-center gap-1.5 rounded-lg border border-verdict-critical/30 px-2.5 py-1.5 text-xs text-verdict-critical hover:bg-verdict-critical/10 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" /> حذف
                </button>
              </div>
            ))}
        </section>
      )}

      {tab === 'assessments' && (
        <section className="card-surface print-surface divide-y divide-border" aria-label="سجل التقييمات">
          {assessments.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">لم تُنجز أي تقييم محفوظ بعد.</p>}
          {assessments.map((row) => (
            <details key={row.id} className="px-4 py-3 sm:px-5">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{row.kind === 'privacy' ? 'فاحص الخصوصية الشخصية' : 'فاحص الأمان الشخصي'}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.score} / {row.max_score} · {row.band} · {formatDate(row.created_at)}
                  </p>
                </div>
                <VerdictPill tone={row.band === 'ممتاز' ? 'safe' : row.band === 'جيد' ? 'primary' : 'neutral'}>{row.band}</VerdictPill>
              </summary>
              <div className="mt-3 space-y-3 border-t border-border/70 pt-3">
                {row.findings?.improvements && row.findings.improvements.length > 0 ? (
                  <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                    {row.findings.improvements.map((item, index) => (
                      <li key={index}>
                        <span className="font-medium text-foreground">{item.area}: </span>
                        {item.recommendation}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">لا توجد مجالات تحتاج تحسينًا في هذه المحاولة.</p>
                )}
                <div className="no-print flex justify-end">
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    onClick={() => void removeRecord('security_assessments', row.id, () => setAssessments((prev) => prev.filter((item) => item.id !== row.id)))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-verdict-critical/30 px-2.5 py-1.5 text-xs text-verdict-critical hover:bg-verdict-critical/10 disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" /> حذف
                  </button>
                </div>
              </div>
            </details>
          ))}
        </section>
      )}

      {tab === 'incidents' && (
        <section className="card-surface print-surface divide-y divide-border" aria-label="سجل الحوادث">
          {incidents.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">لم تحفظ أي حالة حادث بعد.</p>}
          {incidents.map((row) => (
            <div key={row.id} className="px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">{props.incidentTitles[row.incident_type] ?? row.incident_type}</p>
                <span className="text-xs text-muted-foreground">{formatDate(row.created_at)}</span>
              </div>
              {row.notes && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{row.notes}</p>}
              <p className="mt-1 text-[11px] text-muted-foreground">خطوات محددة: {row.steps_completed?.length ?? 0}</p>
              <div className="no-print mt-2 flex justify-end">
                <button
                  type="button"
                  disabled={busyId === row.id}
                  onClick={() => void removeRecord('incident_reports', row.id, () => setIncidents((prev) => prev.filter((item) => item.id !== row.id)))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-verdict-critical/30 px-2.5 py-1.5 text-xs text-verdict-critical hover:bg-verdict-critical/10 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" /> حذف
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === 'phishing' && (
        <section className="card-surface print-surface divide-y divide-border" aria-label="سجل محاكي رسائل التصيد">
          {phishingRuns.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              لم تخض أي جولة في المحاكي بعد. ابدأ من{' '}
              <Link href="/phishing" className="text-primary hover:underline">
                محاكي رسائل التصيد
              </Link>
              .
            </p>
          )}
          {phishingRuns
            .filter((row) =>
              !normalizedQuery ? true : `محاكي التصيد ${row.score}/${row.total}`.toLowerCase().includes(normalizedQuery),
            )
            .map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                <div>
                  <p className="text-sm">
                    جولة محاكاة التصيد: <span className="font-semibold">{row.score} / {row.total}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    أطول سلسلة صحيحة: {row.best_streak} · {formatDate(row.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === row.id}
                  onClick={() =>
                    void removeRecord('phishing_sim_runs', row.id, () =>
                      setPhishingRuns((prev) => prev.filter((item) => item.id !== row.id)),
                    )
                  }
                  className="no-print inline-flex items-center gap-1.5 rounded-lg border border-verdict-critical/30 px-2.5 py-1.5 text-xs text-verdict-critical hover:bg-verdict-critical/10 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" /> حذف
                </button>
              </div>
            ))}
        </section>
      )}

      {tab === 'games' && (
        <section className="card-surface print-surface divide-y divide-border" aria-label="سجل نتائج لعبة حارس البيانات">
          {gameScores.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              لا توجد نتائج لعبة محفوظة بعد. العب من{' '}
              <Link href="/games" className="text-primary hover:underline">
                لعبة حارس البيانات
              </Link>
              .
            </p>
          )}
          {gameScores
            .filter((row) =>
              !normalizedQuery ? true : `لعبة حارس البيانات ${row.score}`.toLowerCase().includes(normalizedQuery),
            )
            .map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
                <div>
                  <p className="text-sm">
                    لعبة حارس البيانات: <span className="font-semibold">{row.score}</span> نقطة
                  </p>
                  <p className="text-xs text-muted-foreground">
                    أطول سلسلة: {row.best_combo} · المدة: {row.duration_seconds} ث · {formatDate(row.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === row.id}
                  onClick={() =>
                    void removeRecord('game_scores', row.id, () =>
                      setGameScores((prev) => prev.filter((item) => item.id !== row.id)),
                    )
                  }
                  className="no-print inline-flex items-center gap-1.5 rounded-lg border border-verdict-critical/30 px-2.5 py-1.5 text-xs text-verdict-critical hover:bg-verdict-critical/10 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" /> حذف
                </button>
              </div>
            ))}
        </section>
      )}

      <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <Printer className="size-3.5" aria-hidden="true" />
        يُستخدم زر التصدير لطباعة الصفحة الحالية أو حفظها PDF من نافذة الطباعة. لا تُخزَّن كلمات المرور أو محتوى الرسائل الحساسة في
        السجلات.
        {DELETABLE[tab] ? '' : ' بعض السجلات (مثل نتائج الاختبارات والبلاغات) غير قابلة للحذف من هنا للحفاظ على سلامة السجل.'}
      </p>
    </div>
  )
}
