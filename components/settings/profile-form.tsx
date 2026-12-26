'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut, Save, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'

export function ProfileForm({ userId, initialName, email }: { userId: string; initialName: string; email: string }) {
  const router = useRouter()
  const [displayName, setDisplayName] = useState(initialName)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = displayName.trim()
    if (next.length < 2) {
      setError('الاسم يجب أن يكون حرفين على الأقل.')
      return
    }
    setPending(true)
    setError(null)
    setMessage(null)
    const supabase = createClient()
    const { error: updateError } = await supabase.from('profiles').update({ display_name: next.slice(0, 60) }).eq('id', userId)
    setPending(false)
    if (updateError) {
      setError('تعذر حفظ الاسم. حاول مرة أخرى.')
      return
    }
    setMessage('تم حفظ الاسم المعروض')
    toast.success('تم تحديث الاسم المعروض')
    router.refresh()
  }

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/workspace')
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <form onSubmit={save} className="card-surface p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <UserRound className="size-4 text-primary" aria-hidden="true" /> الملف الشخصي
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="display-name" className="mb-1.5 block text-sm font-medium">
              الاسم المعروض
            </label>
            <input
              id="display-name"
              type="text"
              maxLength={60}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="field"
              required
            />
          </div>
          <div>
            <label htmlFor="account-email" className="mb-1.5 block text-sm font-medium">
              البريد الإلكتروني
            </label>
            <input id="account-email" type="email" value={email} disabled dir="ltr" className="field text-start opacity-70" />
            <p className="mt-1 text-[11px] text-muted-foreground">لا يمكن تغيير البريد من هنا حاليًا.</p>
          </div>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-verdict-critical">{error}</p>}
        {message && <p className="mt-3 text-sm text-verdict-safe">{message}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="brand-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#04121f] disabled:opacity-50"
          >
            <Save className="size-4" aria-hidden="true" /> {pending ? 'جارٍ الحفظ…' : 'حفظ التغييرات'}
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-2 rounded-xl border border-destructive/40 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10"
          >
            <LogOut className="size-4" aria-hidden="true" /> تسجيل الخروج
          </button>
        </div>
      </form>
    </div>
  )
}
