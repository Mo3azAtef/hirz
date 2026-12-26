'use client'

import { useMemo, useState } from 'react'
import { Search, Shield, ShieldOff, UserCheck, UserX } from 'lucide-react'
import { ErrorNotice } from '@/components/ui-kit'
import { VerdictPill } from '@/components/verdict-badge'
import { createClient } from '@/lib/supabase/client'

export interface AdminUserRow {
  id: string
  display_name: string
  role: 'user' | 'admin'
  status: 'active' | 'suspended'
  created_at: string
}

const RPC_ERRORS: Record<string, string> = {
  not_authorized: 'ليست لديك صلاحية إدارية.',
  invalid_role: 'الدور غير صالح.',
  invalid_status: 'الحالة غير صالحة.',
  cannot_change_own_role: 'لا يمكنك تغيير دور حسابك.',
  cannot_suspend_self: 'لا يمكنك إيقاف حسابك.',
}

function translateError(message: string) {
  const key = Object.keys(RPC_ERRORS).find((code) => message.includes(code))
  return key ? RPC_ERRORS[key] : 'تعذر تنفيذ العملية. حاول مرة أخرى.'
}

export function UsersManager({ users: initialUsers, currentUserId }: { users: AdminUserRow[]; currentUserId: string }) {
  const [users, setUsers] = useState(initialUsers)
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'admin'>('all')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return users.filter((user) => {
      if (roleFilter !== 'all' && user.role !== roleFilter) return false
      if (!q) return true
      return `${user.display_name} ${user.id}`.toLowerCase().includes(q)
    })
  }, [users, query, roleFilter])

  async function changeRole(user: AdminUserRow) {
    const nextRole = user.role === 'admin' ? 'user' : 'admin'
    setBusyId(user.id)
    setError(null)
    setMessage(null)
    const supabase = createClient()
    const { error: rpcError } = await supabase.rpc('admin_update_user_role', { p_user_id: user.id, p_role: nextRole })
    setBusyId(null)
    if (rpcError) {
      setError(translateError(rpcError.message))
      return
    }
    setUsers((prev) => prev.map((item) => (item.id === user.id ? { ...item, role: nextRole } : item)))
    setMessage(`تم تحديث دور ${user.display_name || 'المستخدم'} إلى ${nextRole === 'admin' ? 'مدير' : 'مستخدم'}`)
  }

  async function changeStatus(user: AdminUserRow) {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active'
    setBusyId(user.id)
    setError(null)
    setMessage(null)
    const supabase = createClient()
    const { error: rpcError } = await supabase.rpc('admin_set_user_status', { p_user_id: user.id, p_status: nextStatus })
    setBusyId(null)
    if (rpcError) {
      setError(translateError(rpcError.message))
      return
    }
    setUsers((prev) => prev.map((item) => (item.id === user.id ? { ...item, status: nextStatus } : item)))
    setMessage(`تم ${nextStatus === 'suspended' ? 'إيقاف' : 'تفعيل'} حساب ${user.display_name || 'المستخدم'}`)
  }

  return (
    <div className="space-y-4">
      <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="users-search" className="sr-only">
            بحث عن مستخدم
          </label>
          <input
            id="users-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث بالاسم أو المعرّف…"
            className="field h-10 ps-9"
          />
        </div>
        <div className="flex items-center gap-2">
          {(['all', 'user', 'admin'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setRoleFilter(item)}
              aria-pressed={roleFilter === item}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${
                roleFilter === item ? 'border-primary/45 bg-primary/12 text-primary' : 'border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {item === 'all' ? 'الكل' : item === 'admin' ? 'المديرون' : 'المستخدمون'}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorNotice message={error} />}
      {message && <p className="text-sm text-verdict-safe">{message}</p>}

      <div className="card-surface print-surface overflow-x-auto">
        <table className="w-full min-w-[640px] text-start text-sm">
          <caption className="sr-only">قائمة المستخدمين وإدارة الأدوار والحالة</caption>
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3 text-start font-medium">المستخدم</th>
              <th scope="col" className="px-4 py-3 text-start font-medium">الدور</th>
              <th scope="col" className="px-4 py-3 text-start font-medium">الحالة</th>
              <th scope="col" className="px-4 py-3 text-start font-medium">تاريخ الانضمام</th>
              <th scope="col" className="px-4 py-3 text-start font-medium">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((user) => {
              const isSelf = user.id === currentUserId
              return (
                <tr key={user.id} className="align-middle">
                  <td className="px-4 py-3">
                    <p className="font-medium">{user.display_name || 'بدون اسم'}</p>
                    <p className="font-mono text-[10px] text-muted-foreground" dir="ltr">
                      {user.id}
                    </p>
                    {isSelf && <span className="mt-1 inline-block text-[10px] text-primary">أنت</span>}
                  </td>
                  <td className="px-4 py-3">
                    <VerdictPill tone={user.role === 'admin' ? 'primary' : 'neutral'}>
                      {user.role === 'admin' ? 'مدير' : 'مستخدم'}
                    </VerdictPill>
                  </td>
                  <td className="px-4 py-3">
                    <VerdictPill tone={user.status === 'active' ? 'safe' : 'danger'}>
                      {user.status === 'active' ? 'نشط' : 'موقوف'}
                    </VerdictPill>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {new Date(user.created_at).toLocaleDateString('ar-SA', { dateStyle: 'medium' })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isSelf || busyId === user.id}
                        onClick={() => void changeRole(user)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-primary disabled:opacity-40"
                      >
                        {user.role === 'admin' ? <ShieldOff className="size-3.5" aria-hidden="true" /> : <Shield className="size-3.5" aria-hidden="true" />}
                        {user.role === 'admin' ? 'إلغاء الإدارة' : 'ترقية إلى مدير'}
                      </button>
                      <button
                        type="button"
                        disabled={isSelf || busyId === user.id}
                        onClick={() => void changeStatus(user)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs disabled:opacity-40 ${
                          user.status === 'active'
                            ? 'border-verdict-critical/35 text-verdict-critical hover:bg-verdict-critical/10'
                            : 'border-verdict-safe/35 text-verdict-safe hover:bg-verdict-safe/10'
                        }`}
                      >
                        {user.status === 'active' ? <UserX className="size-3.5" aria-hidden="true" /> : <UserCheck className="size-3.5" aria-hidden="true" />}
                        {user.status === 'active' ? 'إيقاف الحساب' : 'تفعيل الحساب'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                  لا يوجد مستخدمون مطابقون.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card-surface p-4 text-xs leading-relaxed text-muted-foreground">
        <p className="font-medium text-foreground">كيف تُحمى الصلاحيات؟</p>
        <p className="mt-1">
          تغيير الأدوار وحالة الحساب يتم عبر دوال قاعدة بيانات (RPC) تعمل بصلاحية المالك وتتحقق داخليًا من أن المنفّذ مدير نشط،
          وتمنع تغيير دورك أو إيقاف حسابك. كل عملية تُكتب في سجل التدقيق. لا يمكن لمستخدم عادي ترقية نفسه أو الوصول إلى هذه الصفحة.
        </p>
      </div>
    </div>
  )
}
