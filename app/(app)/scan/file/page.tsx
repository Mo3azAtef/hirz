import { FileSearch } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { FileScanner } from '@/components/scan/file-scanner'

export const metadata = { title: 'فحص الملفات' }

export default function FileScanPage() {
  return (
    <div>
      <PageHeader
        backHref="/scan"
        backLabel="مركز الفحص"
        icon={FileSearch}
        eyebrow="فحص كامل للملف"
        title="فحص الملفات"
        description="تحقق من النوع الحقيقي للملف من توقيعه الثنائي، واحسب بصمته، ثم ارفع الملف كاملًا (بحد أقصى 4 ميجابايت) إلى Kaspersky OpenTIP لفحصه وعرض النتيجة. لا نخزّن الملف على خادم حِرْز."
      />
      <FileScanner />
    </div>
  )
}
