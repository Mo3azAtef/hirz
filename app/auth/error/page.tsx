import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'

export default function AuthErrorPage() {
  return (
    <div className="text-center">
      <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-verdict-critical/30 bg-verdict-critical/10 text-verdict-critical">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </span>
      <h1 className="text-lg font-bold">لم يكتمل التحقق من الرابط</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        قد يكون رابط التحقق منتهيًا أو مستخدمًا من قبل. أعد المحاولة من صفحة تسجيل الدخول.
      </p>
      <Link
        href="/auth/login"
        className="brand-gradient mt-6 inline-flex h-10 items-center justify-center rounded-xl px-5 text-sm font-semibold text-[#04121f]"
      >
        العودة لتسجيل الدخول
      </Link>
    </div>
  )
}
