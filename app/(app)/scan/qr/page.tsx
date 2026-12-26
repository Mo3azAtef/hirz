import { QrCode } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { QrScanner } from '@/components/scan/qr-scanner'

export const metadata = { title: 'فحص رمز QR' }

export default function QrScanPage() {
  return (
    <div>
      <PageHeader
        backHref="/scan"
        backLabel="مركز الفحص"
        icon={QrCode}
        eyebrow="QR Scanner"
        title="فحص رمز QR"
        description="اقرأ الرمز من صورة أو عبر الكاميرا بعد منح الإذن. نعرض المحتوى المستخرج أولًا، وإذا كان رابطًا نمرّره إلى فحص السمعة دون فتحه تلقائيًا."
      />
      <QrScanner />
    </div>
  )
}
