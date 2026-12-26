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
        eyebrow="فحص السمعة بالبصمة"
        title="فحص الملفات"
        description="تحقق من النوع الحقيقي للملف من توقيعه الثنائي، واحسب SHA-256، واستعلم عن سمعة البصمة في Kaspersky OpenTIP. لا نرفع الملف نفسه إلى Kaspersky ولا نخزّنه."
      />
      <FileScanner />
    </div>
  )
}
