'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = searchParams.get('next') || '/workspace'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setPending(true)
    const supabase = createClient()
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (authError) {
      setPending(false)
      if (authError.status === 429) {
        setError('محاولات كثيرة خلال وقت قصير. انتظر دقيقة ثم أعد المحاولة.')
      } else if (/email.*not.*confirmed/i.test(authError.message)) {
        setError('البريد الإلكتروني غير مؤكد بعد. تحقق من بريدك لتفعيل الحساب.')
      } else if (/invalid.*(login|credentials)/i.test(authError.message)) {
        setError('البريد الإلكتروني أو كلمة المرور غير صحيحة.')
      } else {
        setError('تعذر تسجيل الدخول حاليًا. حاول مرة أخرى بعد قليل.')
      }
      return
    }
    if (data.session) {
      router.replace(next.startsWith('/') ? next : '/workspace')
      router.refresh()
    }
  }

  return (
    <>
      <h1 className="text-xl font-bold">تسجيل الدخول</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">ادخل إلى حسابك لمتابعة فحوصاتك وتقاريرك.</p>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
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
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="block text-sm font-medium">
              كلمة المرور
            </label>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              dir="ltr"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="field pe-11 text-start"
              placeholder="••••••••"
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
          <LogIn className="size-4" aria-hidden="true" />
          {pending ? 'جارٍ الدخول…' : 'دخول'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        لا تملك حسابًا؟{' '}
        <Link href="/auth/sign-up" className="font-medium text-primary hover:underline">
          إنشاء حساب جديد
        </Link>
      </p>
    </>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">جارٍ التحميل…</p>}>
      <LoginForm />
    </Suspense>
  )
}
