import Link from 'next/link'
import { Logo } from '@/components/brand/logo'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="pointer-events-none absolute inset-0 grid-pattern opacity-60" aria-hidden="true" />
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo variant="white" href="/workspace" className="h-14" priority />
          <p className="mt-2 text-sm text-muted-foreground">حسابك يحفظ فحوصاتك وتقاريرك وتقدمك التعليمي.</p>
        </div>
        <div className="card-surface p-6 sm:p-7">{children}</div>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          يمكنك استخدام الأدوات العامة كزائر دون تسجيل.{' '}
          <Link href="/workspace" className="text-primary hover:underline">
            العودة إلى مساحة العمل
          </Link>
        </p>
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          © {new Date().getFullYear()} حِرْز HIRZ — تم التطوير بواسطة معاذ عاطف. جميع الحقوق محفوظة.
        </p>
      </div>
    </div>
  )
}
