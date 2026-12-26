import { Flag } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SectionSubnav } from '@/components/section-subnav'
import { ThreatReportForm } from '@/components/report/report-form'
import { getCurrentUser } from '@/lib/auth'

export const metadata = { title: 'الإبلاغ عن تهديد' }

export default async function ReportPage() {
  const user = await getCurrentUser()

  return (
    <div>
      <PageHeader
        icon={Flag}
        eyebrow="Threat Reporting Center"
        title="الإبلاغ عن تهديد رقمي"
        description="أبلغ عن رابط مشبوه أو صفحة احتيال أو رسالة تصيد أو انتحال جهة رسمية. يُرسل البلاغ إلى لوحة مراجعة الإدارة، ولا يُنشر تلقائيًا كتهديد مؤكد."
      />
      <SectionSubnav section="incident" />
      <ThreatReportForm signedIn={Boolean(user)} />
    </div>
  )
}
