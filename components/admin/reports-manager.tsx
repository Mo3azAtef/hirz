'use client'

import { useMemo, useState } from 'react'
import { Search, Trash2 } from 'lucide-react'
import { ErrorNotice } from '@/components/ui-kit'
import { VerdictPill } from '@/components/verdict-badge'
import { createClient } from '@/lib/supabase/client'
import { REPORT_STATUS_LABELS, REPORT_TYPE_LABELS, type ReportStatus } from '@/lib/types'

export interface AdminReportRow {
  id: string
  user_id: string | null
  report_type: string
  target: string
  details: string | null
  is_anonymous: boolean
  status: ReportStatus
  admin_notes: string | null
  created_at: string
}

const STATUSES = Object.keys(REPORT_STATUS_LABELS) as ReportStatus[]

export function ReportsManager({ reports: initial }: { reports: AdminReportRow[] }) {
  const [reports, setReports] = useState(initial)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [drafts, setDrafts] = useState<Record<string, { status: ReportStatus; notes: string }>>(() =>
    Object.fromEntries(initial.map((report) => [report.id, { status: report.status, notes: report.admin_notes ?? '' }])),
  )
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return reports.filter((report) => {
      if (statusFilter !== 'all' && report.status !== statusFilter) return false
      if (!q) return true
      return `${report.target} ${report.details ?? ''} ${report.report_type}`.toLowerCase().includes(q)
    })
  }, [reports, query, statusFilter])

  async function save(report: AdminReportRow) {
    const draft = drafts[report.id]
    if (!draft) return
    setBusyId(report.id)
    setError(null)
    setMessage(null)
    const supabase = createClient()
    const { error: updateError } = await supabase
      .from('threat_reports')
      .update({ status: draft.status, admin_notes: draft.notes.trim() ? draft.notes.trim().slice(0, 2000) : null })
      .eq('id', report.id)
    setBusyId(null)
    if (updateError) {
      setError('تعذر تحديث البلاغ. تحقق من صلاحياتك وحاول مرة أخرى.')
      return
    }
    setReports((prev) => prev.map((item) => (item.id === report.id ? { ...item, status: draft.status, admin_notes: draft.notes.trim() || null } : item)))
    setMessage('تم تحديث حالة البلاغ وملاحظاته')
  }

  async function remove(report: AdminReportRow) {
    setBusyId(report.id)
    setError(null)
    setMessage(null)
    const supabase = createClient()
    const { error: deleteError } = await supabase.from('threat_reports').delete().eq('id', report.id)
    setBusyId(null)
    if (deleteError) {
      setError('تعذر حذف البلاغ (أرشفته) — حاول مرة أخرى.')
      return
    }
    setReports((prev) => prev.filter((item) => item.id !== report.id))
    setMessage('تم أرشفة البلاغ وحذفه من القائمة النشطة')
  }

  return (
    <div className="space-y-4">
      <div className="card-surface flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="admin-reports-search" className="sr-only">
            بحث في البلاغات
          </label>
          <input
            id="admin-reports-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث في الرابط أو التفاصيل…"
            className="field h-10 ps-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            aria-pressed={statusFilter === 'all'}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${statusFilter === 'all' ? 'border-primary/45 bg-primary/12 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
          >
            الكل
          </button>
          {STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              aria-pressed={statusFilter === status}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${statusFilter === status ? 'border-primary/45 bg-primary/12 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
            >
              {REPORT_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorNotice message={error} />}
      {message && <p className="text-sm text-verdict-safe">{message}</p>}

      {filtered.length === 0 && (
        <div className="card-surface p-8 text-center text-sm text-muted-foreground">لا توجد بلاغات مطابقة.</div>
      )}

      <div className="space-y-4">
        {filtered.map((report) => {
          const draft = drafts[report.id] ?? { status: report.status, notes: report.admin_notes ?? '' }
          return (
            <article key={report.id} className="card-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold">{REPORT_TYPE_LABELS[report.report_type] ?? report.report_type}</h2>
                    <VerdictPill tone={report.status === 'verified' ? 'safe' : report.status === 'rejected' ? 'danger' : 'primary'}>
                      {REPORT_STATUS_LABELS[report.status] ?? report.status}
                    </VerdictPill>
                    {report.is_anonymous && <VerdictPill>مُبلِّغ مجهول عن العامة</VerdictPill>}
                    {!report.user_id && <VerdictPill>بلاغ زائر</VerdictPill>}
                  </div>
                  <p className="mt-1.5 break-all text-sm text-foreground/90" dir="auto">
                    {report.target}
                  </p>
                  {report.details && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{report.details}</p>}
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    {new Date(report.created_at).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-[200px_1fr_auto] sm:items-end">
                <div>
                  <label htmlFor={`status-${report.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                    الحالة
                  </label>
                  <select
                    id={`status-${report.id}`}
                    value={draft.status}
                    onChange={(event) =>
                      setDrafts((prev) => ({ ...prev, [report.id]: { ...draft, status: event.target.value as ReportStatus } }))
                    }
                    className="field h-10"
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {REPORT_STATUS_LABELS[status]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`notes-${report.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                    ملاحظات إدارية (تظهر للمُبلِّغ في سجله)
                  </label>
                  <input
                    id={`notes-${report.id}`}
                    type="text"
                    maxLength={2000}
                    value={draft.notes}
                    onChange={(event) =>
                      setDrafts((prev) => ({ ...prev, [report.id]: { ...draft, notes: event.target.value } }))
                    }
                    placeholder="مثال: تم التحقق من الرابط وإرساله لقائمة الحظر…"
                    className="field h-10"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busyId === report.id}
                    onClick={() => void save(report)}
                    className="brand-gradient h-10 rounded-xl px-4 text-sm font-semibold text-[#04121f] disabled:opacity-50"
                  >
                    {busyId === report.id ? 'جارٍ الحفظ…' : 'حفظ'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === report.id}
                    onClick={() => void remove(report)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-verdict-critical/35 px-3 text-xs text-verdict-critical hover:bg-verdict-critical/10 disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" /> أرشفة
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
