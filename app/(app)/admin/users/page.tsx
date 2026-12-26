import { Users } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { UsersManager, type AdminUserRow } from '@/components/admin/users-manager'
import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'إدارة المستخدمين' }

export default async function AdminUsersPage() {
  const { user } = await requireAdmin()
  const supabase = await createClient()
  const { data } = await supabase
    .from('profiles')
    .select('id, display_name, role, status, created_at')
    .order('created_at', { ascending: false })
    .limit(300)

  return (
    <div>
      <PageHeader
        icon={Users}
        eyebrow="إدارة المستخدمين"
        title="المستخدمون والأدوار وحالة الحساب"
        description="ابحث عن المستخدمين، ارفع أو ألغِ صلاحية الإدارة، وأوقف أو فعّل الحسابات المخالفة. تُنفَّذ التغييرات عبر دوال خادم آمنة وتُسجَّل في سجل التدقيق."
      />
      <UsersManager users={(data as AdminUserRow[] | null) ?? []} currentUserId={user.id} />
    </div>
  )
}
