'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ADMIN_NAV } from '@/lib/nav'

export function AdminNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="أقسام لوحة الإدارة" className="mb-6 flex flex-wrap gap-2">
      {ADMIN_NAV.map((item) => {
        const active = pathname === item.href
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${
              active
                ? 'border-primary/45 bg-primary/12 text-primary'
                : 'border-border bg-surface-1/60 text-muted-foreground hover:border-white/20 hover:text-foreground'
            }`}
          >
            <Icon className="size-4" aria-hidden="true" />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
