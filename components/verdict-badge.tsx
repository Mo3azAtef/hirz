import { AlertOctagon, AlertTriangle, CheckCircle2, CircleHelp, Info, ShieldX } from 'lucide-react'
import { SEVERITY_LABELS, type Severity } from '@/lib/types'

const STYLES: Record<Severity, string> = {
  critical: 'border-verdict-critical/40 bg-verdict-critical/10 text-verdict-critical',
  high: 'border-verdict-high/40 bg-verdict-high/10 text-verdict-high',
  medium: 'border-verdict-medium/40 bg-verdict-medium/10 text-verdict-medium',
  low: 'border-verdict-low/40 bg-verdict-low/10 text-verdict-low',
  none: 'border-verdict-safe/40 bg-verdict-safe/10 text-verdict-safe',
  unknown: 'border-verdict-unknown/40 bg-verdict-unknown/10 text-verdict-unknown',
}

const ICONS: Record<Severity, React.ComponentType<{ className?: string }>> = {
  critical: ShieldX,
  high: AlertOctagon,
  medium: AlertTriangle,
  low: Info,
  none: CheckCircle2,
  unknown: CircleHelp,
}

export function severityStyle(severity: Severity) {
  return STYLES[severity] ?? STYLES.unknown
}

export function SeverityBadge({ severity, className = '' }: { severity: Severity; className?: string }) {
  const Icon = ICONS[severity] ?? ICONS.unknown
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${severityStyle(severity)} ${className}`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      الخطورة: {SEVERITY_LABELS[severity] ?? 'غير معروف'}
    </span>
  )
}

export function VerdictPill({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'primary' | 'safe' | 'danger' }) {
  const tones = {
    neutral: 'border-border bg-muted/60 text-muted-foreground',
    primary: 'border-primary/35 bg-primary/10 text-primary',
    safe: 'border-verdict-safe/35 bg-verdict-safe/10 text-verdict-safe',
    danger: 'border-verdict-critical/35 bg-verdict-critical/10 text-verdict-critical',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function severityFromVerdict(verdict: string): Severity {
  const v = verdict.toLowerCase()
  if (/(malware|malicious|phishing|fraud|critical)/.test(v)) return 'critical'
  if (/(suspicious|adware|high)/.test(v)) return 'high'
  if (/(medium|potentially)/.test(v)) return 'medium'
  if (/(low|advertis)/.test(v)) return 'low'
  if (/(clean|safe|no known|none)/.test(v)) return 'none'
  return 'unknown'
}
