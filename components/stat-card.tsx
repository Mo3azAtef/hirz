import type { LucideIcon } from 'lucide-react'

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
}: {
  label: string
  value: string | number
  hint?: string
  icon: LucideIcon
  tone?: 'default' | 'primary' | 'safe' | 'warning'
}) {
  const tones = {
    default: 'text-muted-foreground border-border bg-surface-1/70',
    primary: 'text-primary border-primary/30 bg-primary/10',
    safe: 'text-verdict-safe border-verdict-safe/30 bg-verdict-safe/10',
    warning: 'text-verdict-high border-verdict-high/30 bg-verdict-high/10',
  }
  return (
    <div className="card-surface flex items-center gap-4 p-4">
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl border ${tones[tone]}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-2xl font-bold leading-none text-foreground">{value}</p>
        {hint && <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>}
      </div>
    </div>
  )
}
