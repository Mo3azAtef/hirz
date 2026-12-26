'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Bell,
  Bot,
  Check,
  ChevronDown,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MoreHorizontal,
  ScanSearch,
  Shield,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { QuickSearch } from '@/components/quick-search'
import { ADMIN_NAV, FOOTER_LINKS, MAIN_NAV } from '@/lib/nav'
import { createClient } from '@/lib/supabase/client'

export interface ShellUser {
  id: string
  email: string | null
}

export interface ShellProfile {
  display_name: string
  role: 'user' | 'admin'
  status: 'active' | 'suspended'
}

export interface ShellNotification {
  id: string
  title: string
  body: string | null
  kind: string
  href: string | null
  read_at: string | null
  created_at: string
}

const MOBILE_NAV = [
  { href: '/workspace', label: 'مساحة العمل', icon: LayoutDashboard },
  { href: '/scan', label: 'الفحص', icon: ScanSearch },
  { href: '/academy', label: 'الأكاديمية', icon: GraduationCap },
  { href: '/assistant', label: 'المساعد', icon: Bot },
]

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function NavLink({
  href,
  label,
  description,
  icon: Icon,
  active,
  onNavigate,
}: {
  href: string
  label: string
  description?: string
  icon: React.ComponentType<{ className?: string }>
  active: boolean
  onNavigate?: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
        active
          ? 'bg-gradient-to-l from-primary/15 to-transparent text-foreground ring-1 ring-primary/25'
          : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
      }`}
    >
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
          active
            ? 'border-primary/40 bg-primary/15 text-primary'
            : 'border-border bg-surface-1/70 text-muted-foreground group-hover:text-foreground'
        }`}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{label}</span>
        {description && <span className="block truncate text-[11px] text-muted-foreground/80">{description}</span>}
      </span>
    </Link>
  )
}

export function AppShell({
  user,
  profile,
  notifications,
  children,
}: {
  user: ShellUser | null
  profile: ShellProfile | null
  notifications: ShellNotification[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [items, setItems] = useState(notifications)
  const [moreOpen, setMoreOpen] = useState(false)

  const unread = items.filter((item) => !item.read_at).length
  const isAdmin = profile?.role === 'admin' && profile.status === 'active'
  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'زائر'
  const initials = displayName.trim().slice(0, 2).toUpperCase()

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    setMenuOpen(false)
    router.push('/workspace')
    router.refresh()
  }

  async function openNotification(item: ShellNotification) {
    setBellOpen(false)
    if (!item.read_at) {
      const supabase = createClient()
      await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', item.id)
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n)))
    }
    if (item.href) router.push(item.href)
    else router.refresh()
  }

  const sidebar = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <Logo variant="white" className="h-9" priority />
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="إغلاق القائمة"
          >
            <X className="size-5" />
          </button>
        )}
      </div>
      <div className="mx-5 h-px hairline-gradient" />
      <nav aria-label="التنقل الرئيسي" className="scroll-slim flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {MAIN_NAV.map((item) => (
          <NavLink
            key={item.href}
            {...item}
            active={isActive(pathname, item.href)}
            onNavigate={onNavigate}
          />
        ))}

        {isAdmin && (
          <div className="mt-4 space-y-1 border-t border-border pt-4">
            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground/70">الإدارة</p>
            {ADMIN_NAV.map((item) => (
              <NavLink
                key={item.href}
                {...item}
                active={isActive(pathname, item.href)}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}
      </nav>
      <div className="space-y-1 border-t border-border px-5 py-4">
        {FOOTER_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className="block py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            {item.label}
          </Link>
        ))}
        <p className="pt-2 text-[11px] leading-relaxed text-muted-foreground/60">
          حِرْز أداة مساعدة للتوعية والحماية. لا تضمن المنصة سلامة جهازك أو حساباتك بنسبة 100٪.
        </p>
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[272px] shrink-0 border-e border-sidebar-border bg-sidebar/95 lg:block">
        {sidebar()}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="القائمة">
          <button
            type="button"
            className="absolute inset-0 bg-[#040712]/75 backdrop-blur-sm"
            aria-label="إغلاق القائمة"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 end-0 flex w-[86%] max-w-[320px] flex-col border-s border-sidebar-border bg-sidebar shadow-2xl">
            {sidebar(() => setDrawerOpen(false))}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface-1/70 text-muted-foreground transition-colors hover:text-foreground lg:hidden"
              aria-label="فتح قائمة التنقل"
            >
              <Menu className="size-5" />
            </button>
            <div className="lg:hidden">
              <Logo variant="white" className="h-8" />
            </div>
            <div className="hidden flex-1 lg:flex">
              <QuickSearch />
            </div>
            <div className="ms-auto flex items-center gap-2">
              <Link
                href="/fact-check"
                className="hidden items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2 text-xs font-medium text-primary transition-colors hover:bg-primary/15 md:inline-flex"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                تحقّق من خبر
              </Link>

              {user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setBellOpen((prev) => !prev)
                      setMenuOpen(false)
                    }}
                    aria-label={`الإشعارات${unread ? ` (${unread} غير مقروء)` : ''}`}
                    aria-expanded={bellOpen}
                    className="relative flex size-10 items-center justify-center rounded-xl border border-border bg-surface-1/70 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <Bell className="size-4.5" />
                    {unread > 0 && (
                      <span className="absolute -top-1 -end-1 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                        {unread}
                      </span>
                    )}
                  </button>
                  {bellOpen && (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-40 cursor-default"
                        aria-label="إغلاق الإشعارات"
                        onClick={() => setBellOpen(false)}
                      />
                      <div className="absolute end-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl">
                        <p className="border-b border-border px-4 py-3 text-sm font-semibold">الإشعارات</p>
                        <ul className="max-h-80 overflow-y-auto scroll-slim">
                          {items.length === 0 && (
                            <li className="px-4 py-6 text-center text-xs text-muted-foreground">لا توجد إشعارات بعد.</li>
                          )}
                          {items.map((item) => (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => openNotification(item)}
                                className="flex w-full gap-3 border-b border-border/60 px-4 py-3 text-start transition-colors last:border-0 hover:bg-muted/60"
                              >
                                <span
                                  className={`mt-1.5 size-2 shrink-0 rounded-full ${item.read_at ? 'bg-muted-foreground/40' : 'bg-primary'}`}
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-medium">{item.title}</span>
                                  {item.body && (
                                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{item.body}</span>
                                  )}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}
                </div>
              )}

              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen((prev) => !prev)
                      setBellOpen(false)
                    }}
                    aria-expanded={menuOpen}
                    className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-1/70 pe-2.5 ps-1.5 transition-colors hover:border-white/20"
                  >
                    <span className="brand-gradient flex size-7 items-center justify-center rounded-lg text-[11px] font-bold text-[#04121f]">
                      {initials}
                    </span>
                    <span className="hidden max-w-28 truncate text-sm font-medium sm:block">{displayName}</span>
                    <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
                  </button>
                  {menuOpen && (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-40 cursor-default"
                        aria-label="إغلاق القائمة"
                        onClick={() => setMenuOpen(false)}
                      />
                      <div className="absolute end-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl">
                        <div className="border-b border-border px-4 py-3">
                          <p className="truncate text-sm font-medium">{displayName}</p>
                          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                          {profile?.role === 'admin' && (
                            <span className="mt-2 inline-flex items-center gap-1 rounded-md bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                              <Shield className="size-3" /> مدير النظام
                            </span>
                          )}
                        </div>
                        <div className="p-1.5">
                          <Link
                            href="/settings"
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <UserRound className="size-4" /> الملف الشخصي والإعدادات
                          </Link>
                          <Link
                            href="/reports"
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <LayoutDashboard className="size-4" /> تقاريري وسجلي
                          </Link>
                          <button
                            type="button"
                            onClick={signOut}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
                          >
                            <LogOut className="size-4" /> تسجيل الخروج
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <Link
                  href="/auth/login"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <LogIn className="size-4" aria-hidden="true" />
                  تسجيل الدخول
                </Link>
              )}
            </div>
          </div>
          <div className="h-px hairline-gradient opacity-60" />
        </header>

        <main className="flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pb-12">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        <footer className="border-t border-border px-6 pt-5 pb-24 lg:pb-5">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <div>
              <span>© {new Date().getFullYear()} حِرْز HIRZ — منصة الأمن السيبراني والمواطنة الرقمية.</span>
              <span className="mt-1 block font-medium text-foreground/80">
                تم التطوير بواسطة معاذ عاطف — جميع الحقوق محفوظة.
              </span>
            </div>
            <div className="flex gap-4">
              {FOOTER_LINKS.map((link) => (
                <Link key={link.href} href={link.href} className="hover:text-foreground">
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="تنقل سريع"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <div className="grid grid-cols-5">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] transition-colors ${
                  active ? 'text-primary' : 'text-muted-foreground'
                }`}
              >
                <Icon className="size-5" aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground"
          >
            <MoreHorizontal className="size-5" aria-hidden="true" />
            المزيد
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="كل الأقسام">
          <button
            type="button"
            className="absolute inset-0 bg-[#040712]/75 backdrop-blur-sm"
            aria-label="إغلاق"
            onClick={() => setMoreOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-3xl border-t border-border bg-sidebar p-4 scroll-slim">
            <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold">كل أقسام حِرْز</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="إغلاق"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="grid gap-1">
              {MAIN_NAV.map((item) => (
                <NavLink
                  key={item.href}
                  {...item}
                  active={isActive(pathname, item.href)}
                  onNavigate={() => setMoreOpen(false)}
                />
              ))}
              {!user && (
                <Link
                  href="/auth/login"
                  onClick={() => setMoreOpen(false)}
                  className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
                >
                  <Check className="size-4" /> تسجيل الدخول لحفظ سجلك
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
