'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Search } from 'lucide-react'
import { SERVICES } from '@/lib/nav'

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
}

export function ServicesGrid() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('الكل')

  const categories = useMemo(() => ['الكل', ...Array.from(new Set(SERVICES.map((service) => service.category)))], [])

  const filtered = useMemo(() => {
    const q = normalize(query.trim())
    return SERVICES.filter((service) => {
      const inCategory = category === 'الكل' || service.category === category
      if (!inCategory) return false
      if (!q) return true
      const haystack = normalize(`${service.title} ${service.description} ${service.keywords.join(' ')}`)
      return q.split(/\s+/).every((token) => haystack.includes(token))
    })
  }, [query, category])

  const grouped = useMemo(() => {
    const map = new Map<string, typeof SERVICES>()
    for (const service of filtered) {
      const list = map.get(service.category) ?? []
      list.push(service)
      map.set(service.category, list)
    }
    return Array.from(map.entries())
  }, [filtered])

  return (
    <section aria-labelledby="services-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="services-title" className="text-lg font-bold">
            خدمات حِرْز
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            اختر الخدمة التي تحتاجها، أو ابحث عنها بالاسم أو بالكلمة المفتاحية.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث في الخدمات…"
            aria-label="بحث في خدمات حِرْز"
            className="field ps-9"
          />
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="تصنيفات الخدمات">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            aria-pressed={category === item}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              category === item
                ? 'border-primary/50 bg-primary/15 text-primary'
                : 'border-border bg-surface-1/60 text-muted-foreground hover:border-white/20 hover:text-foreground'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {grouped.length === 0 && (
        <div className="card-surface p-8 text-center text-sm text-muted-foreground">
          لا توجد خدمة تطابق البحث. جرّب كلمات مثل «رابط» أو «خصوصية» أو «أكاديمية».
        </div>
      )}

      <div className="space-y-7">
        {grouped.map(([groupName, items]) => (
          <div key={groupName}>
            <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              {groupName}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((service) => {
                const Icon = service.icon
                return (
                  <Link
                    key={`${service.href}-${service.title}`}
                    href={service.href}
                    className="group card-surface relative flex flex-col gap-3 overflow-hidden p-4 transition-all hover:border-primary/35 hover:bg-surface-2/80 focus-visible:border-primary"
                  >
                    <span
                      className="absolute inset-x-0 top-0 h-px hairline-gradient opacity-0 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-gradient-to-br from-primary/15 to-brand-violet/10 text-primary">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <ArrowLeft
                        className="size-4 text-muted-foreground/50 transition-all group-hover:-translate-x-0.5 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">{service.title}</h4>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{service.description}</p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
