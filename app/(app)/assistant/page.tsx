import { Bot } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { AssistantChat } from '@/components/assistant/assistant-chat'

export const metadata = { title: 'المساعد الذكي' }

export default function AssistantPage() {
  return (
    <div>
      <PageHeader
        icon={Bot}
        eyebrow="HIRZ AI Assistant"
        title="المساعد السيبراني الذكي"
        description="اسأل بالعربية عن أي مفهوم سيبراني أو موقف رقمي، واطلب تفسير تقرير فحص أو خطوات حماية. يُجيب المساعد بوضوح، ويعترف بحدود معرفته، ولا يختلق نتائج فحص أو مصادر."
      />
      <AssistantChat />
    </div>
  )
}
