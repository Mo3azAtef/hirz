import { FileText } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { ContentManager, type TipRow } from '@/components/admin/content-manager'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'إدارة المحتوى والتنبيهات' }

export default async function AdminContentPage() {
  const supabase = await createClient()
  const [tipsResult, noticeResult] = await Promise.all([
    supabase.from('safety_tips').select('id, category, title, body, published').order('created_at', { ascending: false }).limit(200),
    supabase.from('app_settings').select('value').eq('key', 'platform_notice').maybeSingle(),
  ])

  const noticeValue = noticeResult.data?.value as { text?: string } | undefined
  return (
    <div>
      <PageHeader
        icon={FileText}
        eyebrow="إدارة المحتوى"
        title="النصائح الأمنية والإعلانات والتنبيهات"
        description="أضف نصائح أمنية أو أخفِها، حدّث إعلان المنصة، وأرسل تنبيهًا لكل المستخدمين النشطين. كل المحتوى محمي بسياسات RLS تسمح بالكتابة للمدير فقط."
      />
      <ContentManager
        tips={(tipsResult.data as TipRow[] | null) ?? []}
        notice={typeof noticeValue?.text === 'string' ? noticeValue.text : ''}
      />
    </div>
  )
}
