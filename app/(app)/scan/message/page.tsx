import { MessageSquareWarning } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { MessageAnalyzer } from '@/components/scan/message-analyzer'

export const metadata = { title: 'تحليل الرسائل المشبوهة' }

export default function MessageScanPage() {
  return (
    <div>
      <PageHeader
        backHref="/scan"
        backLabel="مركز الفحص"
        icon={MessageSquareWarning}
        eyebrow="Message Analyzer"
        title="تحليل الرسائل المشبوهة"
        description="الصق رسالة نصية أو بريدًا أو SMS مشبوهًا. يرصد حِرْز مؤشرات التصيد والاستعجال وطلب البيانات والروابط، ويمكن أن يحصل على تفسير من نموذج الذكاء الاصطناعي عند موافقتك على المعالجة الخارجية."
      />
      <MessageAnalyzer />
    </div>
  )
}
