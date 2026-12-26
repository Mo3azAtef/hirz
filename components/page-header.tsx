import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export function PageHeader({
  title,
  description,
  eyebrow,
  icon: Icon,
  backHref,
  backLabel,
  actions,
}: {
  title: string
  description?: string
  eyebrow?: string
  icon?: React.ComponentType<{ className?: string }>
  backHref?: string
  backLabel?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-7">
      {backHref && (
        <Link
          href={backHref}
          className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowRight className="size-3.5" aria-hidden="true" />
          {backLabel ?? 'رجوع'}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          {Icon && (
            <span className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/20 to-brand-violet/15 text-primary">
              <Icon className="size-6" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && (
              <p className="mb-1 text-xs font-medium tracking-wide text-primary/90">{eyebrow}</p>
            )}
            <h1 className="text-2xl font-bold leading-tight text-balance text-foreground sm:text-3xl">{title}</h1>
            {description && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-pretty text-muted-foreground">{description}</p>
            )}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}
