import { Siren } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SectionSubnav } from '@/components/section-subnav'
import { IncidentGuide } from '@/components/incident/incident-guide'
import { getCurrentUser } from '@/lib/auth'
import { INCIDENT_TYPES } from '@/lib/incidents'

export const metadata = { title: 'الاستجابة للحوادث السيبرانية' }

export default async function IncidentPage() {
  const user = await getCurrentUser()

  return (
    <div>
      <PageHeader
        icon={Siren}
        eyebrow="Cyber Incident Response Center"
        title="مركز الاستجابة للحوادث السيبرانية"
        description="إذا تعرّضت لحادث رقمي، ابدأ من هنا. اختر نوع المشكلة لتحصل على خطوات مرتبة: ما تفعله أولًا، ما تتجنبه، كيف تحمي حساباتك، كيف تحفظ الأدلة، وكيف تبلغ الجهة المختصة."
      />
      <SectionSubnav section="incident" />
      <IncidentGuide incidents={INCIDENT_TYPES} signedIn={Boolean(user)} />
    </div>
  )
}
