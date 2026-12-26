import { Globe } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { DomainScanner } from '@/components/scan/domain-scanner'

export const metadata = { title: 'فحص النطاق وعنوان IP' }

export default function DomainScanPage() {
  return (
    <div>
      <PageHeader
        backHref="/scan"
        backLabel="مركز الفحص"
        icon={Globe}
        eyebrow="Domain & IP Reputation"
        title="فحص النطاق وعنوان IP"
        description="تحقّق من سمعة نطاق أو عنوان IP عبر Kaspersky OpenTIP مع مؤشرات بنيوية للنطاقات. النتائج غير المتاحة تُعرض كغير معروفة، ولا تُستبدل أبدًا بنتيجة «سليم»."
      />
      <DomainScanner />
    </div>
  )
}
