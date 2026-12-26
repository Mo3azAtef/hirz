import { Flag } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { ReportsManager, type AdminReportRow } from '@/components/admin/reports-manager'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'إدارة البلاغات' }

export default async function AdminReportsPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('threat_reports')
    .select('id, user_id, report_type, target, details, is_anonymous, status, admin_notes, created_at')
    .order('created_at', { ascending: false })
    .limit(200)

  return (
    <div>
      <PageHeader
        icon={Flag}
        eyebrow="إدارة البلاغات"
        title="مراجعة بلاغات التهديدات"
        description="راجع البلاغات الواردة من المستخدمين والزوار، غيّر حالتها (جديد، قيد المراجعة، تم التحقق، غير مؤكد، مرفوض، مغلق)، أضف ملاحظات إدارية تظهر للمُبلِّغ، أو أرشف البلاغ. البلاغات محمية بسياسات RLS للمدير فقط."
      />
      <ReportsManager reports={(data as AdminReportRow[] | null) ?? []} />
    </div>
  )
}
