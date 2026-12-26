import { Newspaper } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { FactChecker } from '@/components/fact-check/fact-checker'

export const metadata = { title: 'التحقق من المعلومات' }

export default function FactCheckPage() {
  return (
    <div>
      <PageHeader
        icon={Newspaper}
        eyebrow="Fact Check Center"
        title="مركز التحقق من المعلومات والشائعات"
        description="تحقق من الأخبار والادعاءات والمنشورات قبل مشاركتها: تفكيك الادعاء، بحث على الويب عن مصادر مستقلة، تصنيف واضح (صحيح، مضلل، غير مثبت…)، وأدلة قابلة للفتح مع حدود التحقق."
      />
      <FactChecker />
    </div>
  )
}
