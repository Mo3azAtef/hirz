import { Link2 } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { UrlScanner } from '@/components/scan/url-scanner'

export const metadata = { title: 'فحص الروابط' }

export default function UrlScanPage() {
  return (
    <div>
      <PageHeader
        backHref="/scan"
        backLabel="مركز الفحص"
        icon={Link2}
        eyebrow="URL Scanner"
        title="فحص الروابط"
        description="الصق الرابط المشبوه وسنحلله دون فتحه: صيغة الرابط، النطاق، المؤشرات البنيوية، ثم سمعة الرابط في Kaspersky OpenTIP وURLhaus مع مقارنة النتائج."
      />
      <UrlScanner />
    </div>
  )
}
