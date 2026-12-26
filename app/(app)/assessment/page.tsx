import { ClipboardList } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SectionSubnav } from '@/components/section-subnav'
import { AssessmentRunner } from '@/components/assessment/assessment-runner'
import { getCurrentUser } from '@/lib/auth'

export const metadata = { title: 'فاحص الأمان الشخصي' }

export default async function AssessmentPage() {
  const user = await getCurrentUser()

  return (
    <div>
      <PageHeader
        icon={ClipboardList}
        eyebrow="Personal Cybersecurity Assessment"
        title="فاحص الأمان الشخصي"
        description="عشرة أسئلة تقيس عاداتك الرقمية في كلمات المرور والمصادقة الثنائية وحماية البريد والتعامل مع الروابط والشائعات. النتيجة تتضمن نقاط قوتك وخطة تحسين عملية."
      />
      <SectionSubnav section="accounts" />
      <AssessmentRunner kind="security" signedIn={Boolean(user)} />
    </div>
  )
}
