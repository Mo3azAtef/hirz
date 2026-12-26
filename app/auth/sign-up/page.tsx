'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, UserPlus } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function SignUpPage() {
  const router = useRouter()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('كلمة المرور يجب ألا تقل عن 8 أحرف.')
      return
    }

    setPending(true)
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: displayName.trim(), email: email.trim(), password }),
      })
      const payload = await response.json().catch(() => ({}))

      if (!response.ok) {
        setPending(false)
        setError(payload.error || 'تعذر إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.')
        return
      }

      const supabase = createClient()
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (signInError) {
        setPending(false)
        setError('تم إنشاء الحساب، لكن تعذر الدخول تلقائيًا. انتقل إلى صفحة تسجيل الدخول.')
        return
      }
      router.replace('/workspace')
      router.refresh()
    } catch {
      setPending(false)
      setError('تعذر الاتصال بالخدمة. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.')
    }
  }

  return (
    <>
      <h1 className="text-xl font-bold">إنشاء حساب</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        حساب واحد يحفظ فحوصاتك، بلاغاتك، تقدمك في الأكاديمية، وسجلات الرفاه الرقمي.
      </p>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="displayName" className="mb-1.5 block text-sm font-medium">
            الاسم المعروض
          </label>
          <input
            id="displayName"
            type="text"
            required
            maxLength={60}
            autoComplete="name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            className="field"
            placeholder="مثال: سارة"
          />
        </div>
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
            البريد الإلكتروني
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            dir="ltr"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="field text-start"
            placeholder="name@example.com"
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium">
            كلمة المرور
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              dir="ltr"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="field pe-11 text-start"
              placeholder="8 أحرف على الأقل"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            لا تستخدم كلمة مرور تستعملها في حسابات أخرى. لديك أداة لقياس القوة بعد الدخول.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-verdict-critical/30 bg-verdict-critical/10 px-3 py-2 text-sm text-verdict-critical">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="brand-gradient flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-[#04121f] transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <UserPlus className="size-4" aria-hidden="true" />
          {pending ? 'جارٍ إنشاء الحساب…' : 'إنشاء الحساب'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        لديك حساب؟{' '}
        <Link href="/auth/login" className="font-medium text-primary hover:underline">
          تسجيل الدخول
        </Link>
      </p>
    </>
  )
}
