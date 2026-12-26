'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, X } from 'lucide-react'
import { SERVICES } from '@/lib/nav'

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
}

export function QuickSearch() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(() => {
    const q = normalize(query)
    if (!q) return SERVICES.slice(0, 8)
    return SERVICES.filter((service) => {
      const haystack = normalize(`${service.title} ${service.description} ${service.keywords.join(' ')}`)
      return q.split(/\s+/).every((token) => haystack.includes(token))
    }).slice(0, 10)
  }, [query])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((prev) => !prev)
      }
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
      const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
      return () => window.clearTimeout(timer)
    }
  }, [open])

  function go(href: string) {
    setOpen(false)
    router.push(href)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="ابحث عن خدمة"
        className="group flex h-10 w-full max-w-md items-center gap-2 rounded-xl border border-border bg-surface-1/70 px-3 text-sm text-muted-foreground transition-colors hover:border-white/20 hover:text-foreground"
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">ابحث عن خدمة…</span>
        <kbd className="ms-auto hidden rounded-md border border-border bg-background/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
          Ctrl K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-start justify-center bg-[#040712]/75 p-4 pt-[12vh] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="البحث في خدمات حِرْز"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false)
          }}
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl">
            <div className="flex items-center gap-2 border-b border-border px-4">
              <Search className="size-4 text-muted-foreground" aria-hidden="true" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActive(0)
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || event.keyCode === 229) return
                  if (event.key === 'ArrowDown') {
                    event.preventDefault()
                    setActive((prev) => Math.min(prev + 1, results.length - 1))
                  }
                  if (event.key === 'ArrowUp') {
                    event.preventDefault()
                    setActive((prev) => Math.max(prev - 1, 0))
                  }
                  if (event.key === 'Enter' && results[active]) {
                    event.preventDefault()
                    go(results[active].href)
                  }
                }}
                placeholder="اكتب اسم الخدمة أو كلمة مثل: تصيد، كلمة مرور، خبر…"
                className="h-14 flex-1 bg-transparent text-base text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                aria-label="نص البحث"
                role="combobox"
                aria-expanded="true"
                aria-controls="quick-search-results"
                aria-activedescendant={results[active] ? `qs-${active}` : undefined}
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="إغلاق البحث"
              >
                <X className="size-4" />
              </button>
            </div>
            <ul id="quick-search-results" role="listbox" className="max-h-80 overflow-y-auto p-2 scroll-slim">
              {results.length === 0 && (
                <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                  لا توجد خدمة مطابقة. جرّب كلمة أخرى مثل «رابط» أو «خصوصية».
                </li>
              )}
              {results.map((service, index) => {
                const Icon = service.icon
                return (
                  <li key={`${service.href}-${service.title}`} role="option" aria-selected={index === active} id={`qs-${index}`}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(index)}
                      onClick={() => go(service.href)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors ${
                        index === active ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/60'
                      }`}
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-1 text-primary">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{service.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{service.category}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
