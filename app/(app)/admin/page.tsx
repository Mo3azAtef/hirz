import Link from 'next/link'
import {
  Activity,
  BarChart3,
  ClipboardList,
  Flag,
  GraduationCap,
  LayoutDashboard,
  Newspaper,
  ScanSearch,
  Settings2,
  Users,
} from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { StatCard } from '@/components/stat-card'
import { ActivityChart, ScanTypeChart } from '@/components/admin/admin-charts'
import { VerdictPill } from '@/components/verdict-badge'
import { createClient } from '@/lib/supabase/server'
import { REPORT_STATUS_LABELS, REPORT_TYPE_LABELS, type ReportStatus } from '@/lib/types'

export const metadata = { title: 'لوحة الإدارة' }

export default async function AdminOverviewPage() {
  const supabase = await createClient()
  const since = new Date()
  since.setDate(since.getDate() - 13)
  const sinceIso = since.toISOString()

  const [
    usersCount,
    scansCount,
    reportsCount,
    factCount,
    lessonsDoneCount,
    attemptsCount,
    coursesCount,
    scansRecent,
    reportsRecent,
    reportsByStatus,
    auditRecent,
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('scan_history').select('id', { count: 'exact', head: true }),
    supabase.from('threat_reports').select('id', { count: 'exact', head: true }),
    supabase.from('fact_checks').select('id', { count: 'exact', head: true }),
    supabase.from('lesson_progress').select('id', { count: 'exact', head: true }),
    supabase.from('quiz_attempts').select('id', { count: 'exact', head: true }),
    supabase.from('academy_courses').select('id', { count: 'exact', head: true }),
    supabase.from('scan_history').select('type, created_at').gte('created_at', sinceIso).limit(2000),
    supabase.from('threat_reports').select('id, report_type, target, status, created_at').gte('created_at', sinceIso).limit(2000),
    supabase.from('threat_reports').select('status'),
    supabase
      .from('admin_audit_logs')
      .select('id, action, target_type, target_id, details, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
  ])

  const recentScans = (scansRecent.data as { type: string; created_at: string }[] | null) ?? []
  const recentReports = (reportsRecent.data as { id: string; report_type: string; target: string; status: ReportStatus; created_at: string }[] | null) ?? []

  // Activity over the last 14 days
  const days: { key: string; label: string; scans: number; reports: number }[] = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    days.push({ key, label: new Intl.DateTimeFormat('ar-SA', { day: 'numeric', month: 'numeric' }).format(d), scans: 0, reports: 0 })
  }
  for (const scan of recentScans) {
    const key = scan.created_at.slice(0, 10)
    const day = days.find((entry) => entry.key === key)
    if (day) day.scans += 1
  }
  for (const report of recentReports) {
    const key = report.created_at.slice(0, 10)
    const day = days.find((entry) => entry.key === key)
    if (day) day.reports += 1
  }

  // Scan type distribution across all history (aggregate from recent 2000 is fine for a small app; fetch full type list)
  const { data: allScanTypes } = await supabase.from('scan_history').select('type').limit(5000)
  const typeCounts = new Map<string, number>()
  for (const row of (allScanTypes as { type: string }[] | null) ?? []) {
    typeCounts.set(row.type, (typeCounts.get(row.type) ?? 0) + 1)
  }
  const scanTypeData = Array.from(typeCounts.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count)

  const statusCounts = new Map<string, number>()
  for (const row of (reportsByStatus.data as { status: string }[] | null) ?? []) {
    statusCounts.set(row.status, (statusCounts.get(row.status) ?? 0) + 1)
  }

  const auditLogs = (auditRecent.data as { id: string; action: string; target_type: string | null; target_id: string | null; details: Record<string, unknown>; created_at: string }[] | null) ?? []

  return (
    <div>
      <PageHeader
        icon={LayoutDashboard}
        eyebrow="Admin Dashboard"
        title="لوحة تحكم مدير النظام"
        description="إحصاءات حقيقية منسوبة من قاعدة البيانات مباشرة. لا تُستخدم أرقام وهمية أو تقديرية، وكل عملية إدارية حساسة تُسجَّل في سجل التدقيق."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="المستخدمون" value={usersCount.count ?? 0} icon={Users} tone="primary" />
        <StatCard label="عمليات الفحص" value={scansCount.count ?? 0} icon={ScanSearch} />
        <StatCard label="بلاغات التهديدات" value={reportsCount.count ?? 0} icon={Flag} tone="warning" />
        <StatCard label="نتائج التحقق" value={factCount.count ?? 0} icon={Newspaper} />
        <StatCard label="دروس مكتملة" value={lessonsDoneCount.count ?? 0} icon={GraduationCap} tone="safe" />
        <StatCard label="محاولات الاختبارات" value={attemptsCount.count ?? 0} icon={ClipboardList} />
        <StatCard label="مسارات الأكاديمية" value={coursesCount.count ?? 0} icon={GraduationCap} />
        <StatCard
          label="بلاغات بانتظار المراجعة"
          value={(statusCounts.get('new') ?? 0) + (statusCounts.get('reviewing') ?? 0)}
          icon={Activity}
          tone="warning"
        />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-5">
        <section className="card-surface p-5 lg:col-span-3">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold">
            <BarChart3 className="size-4 text-primary" aria-hidden="true" /> النشاط خلال آخر 14 يومًا
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">الفحوصات والبلاغات اليومية المسجلة في قاعدة البيانات.</p>
          <ActivityChart data={days} />
        </section>

        <section className="card-surface p-5 lg:col-span-2">
          <h2 className="mb-1 text-base font-bold">توزيع أنواع الفحوصات</h2>
          <p className="mb-3 text-xs text-muted-foreground">إجمالي الفحوصات المحفوظة حسب النوع.</p>
          {scanTypeData.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">لا توجد فحوصات محفوظة بعد.</p>
          ) : (
            <ScanTypeChart data={scanTypeData} />
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <section className="card-surface p-5">
          <h2 className="mb-3 text-base font-bold">البلاغات حسب الحالة</h2>
          <ul className="space-y-2">
            {Object.entries(REPORT_STATUS_LABELS).map(([status, label]) => (
              <li key={status} className="flex items-center justify-between rounded-xl border border-border bg-surface-1/40 px-3.5 py-2 text-sm">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-bold">{statusCounts.get(status) ?? 0}</span>
              </li>
            ))}
          </ul>
          <Link href="/admin/reports" className="mt-3 inline-block text-sm text-primary hover:underline">
            إدارة البلاغات
          </Link>
        </section>

        <section className="card-surface p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">أحدث البلاغات</h2>
            <Link href="/admin/reports" className="text-xs text-primary hover:underline">
              عرض الكل
            </Link>
          </div>
          {recentReports.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">لا توجد بلاغات في آخر 14 يومًا.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recentReports.slice(0, 6).map((report) => (
                <li key={report.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{REPORT_TYPE_LABELS[report.report_type] ?? report.report_type}</p>
                    <p className="truncate text-xs text-muted-foreground" dir="auto">
                      {report.target}
                    </p>
                  </div>
                  <VerdictPill tone={report.status === 'verified' ? 'safe' : report.status === 'rejected' ? 'danger' : 'primary'}>
                    {REPORT_STATUS_LABELS[report.status] ?? report.status}
                  </VerdictPill>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card-surface mt-6 p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Settings2 className="size-4 text-primary" aria-hidden="true" /> أحدث عمليات سجل التدقيق
          </h2>
          <Link href="/admin/audit" className="text-xs text-primary hover:underline">
            السجل الكامل
          </Link>
        </div>
        {auditLogs.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">لم تُسجَّل عمليات إدارية بعد.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {auditLogs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="font-mono text-xs text-primary" dir="ltr">
                  {log.action}
                </span>
                <span className="text-xs text-muted-foreground">
                  {log.target_type} {log.target_id ? `#${log.target_id.slice(0, 8)}` : ''} ·{' '}
                  {new Date(log.created_at).toLocaleString('ar-SA', { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
