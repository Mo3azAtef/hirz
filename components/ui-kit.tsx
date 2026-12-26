'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Copy, Info, Printer, ShieldAlert } from 'lucide-react'

export function CopyButton({ value, label = 'نسخ' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-1/70 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-white/20 hover:text-foreground"
      aria-label={label}
    >
      {copied ? <Check className="size-3.5 text-verdict-safe" /> : <Copy className="size-3.5" />}
      {copied ? 'تم النسخ' : label}
    </button>
  )
}

export function PrintButton({ label = 'تصدير PDF (طباعة)' }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-1/70 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-white/20"
    >
      <Printer className="size-4" aria-hidden="true" />
      {label}
    </button>
  )
}

export function GuestNotice({ href = '/auth/login', message, actionLabel = 'سجّل الدخول' }: { href?: string; message: string; actionLabel?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/[0.06] px-4 py-3 text-sm">
      <p className="flex items-start gap-2 text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>{message}</span>
      </p>
      <Link
        href={href}
        className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
      >
        {actionLabel}
      </Link>
    </div>
  )
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-2xl border border-verdict-critical/30 bg-verdict-critical/[0.08] px-4 py-3 text-sm text-verdict-critical"
    >
      <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span className="leading-relaxed">{message}</span>
    </div>
  )
}

export function LoadingBlock({ label = 'جارٍ التحليل…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-1/60 px-4 py-6 text-sm text-muted-foreground">
      <span className="relative flex size-5 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
      </span>
      {label}
    </div>
  )
}
