'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ACCOUNT_SUBNAV, INCIDENT_SUBNAV, PLAY_SUBNAV } from '@/lib/nav'

const SECTION_ITEMS = {
  accounts: ACCOUNT_SUBNAV,
  incident: INCIDENT_SUBNAV,
  play: PLAY_SUBNAV,
} as const

export function SectionSubnav({ section }: { section: keyof typeof SECTION_ITEMS }) {
  const pathname = usePathname()
  const items = SECTION_ITEMS[section]

  return (
    <nav aria-label="أقسام فرعية" className="mb-6 flex flex-wrap gap-2">
      {items.map((item) => {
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
