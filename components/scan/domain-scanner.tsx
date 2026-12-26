'use client'

import { useState } from 'react'
import { Globe, Network, ScanSearch } from 'lucide-react'
import { ScanResult } from '@/components/scan/scan-result'
import { ErrorNotice, LoadingBlock } from '@/components/ui-kit'
import { postJson, useScan } from '@/hooks/use-scan'
import type { ScanReport } from '@/lib/types'

export function DomainScanner() {
  const [kind, setKind] = useState<'domain' | 'ip'>('domain')
  const [value, setValue] = useState('')
  const { report, error, pending, savedNote, run, reset } = useScan()

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await run(async () => {
      const payload = await postJson<{ report: ScanReport }>('/api/scan/domain', { value, kind })
      return payload.report
    })
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="card-surface p-5 sm:p-6">
        <fieldset className="mb-4">
          <legend className="mb-2 text-sm font-semibold">نوع العنصر</legend>
          <div className="inline-flex rounded-xl border border-border bg-surface-1/60 p-1" role="tablist" aria-label="نوع الفحص">
            {(
              [
                { key: 'domain', label: 'نطاق Domain', icon: Globe },
                { key: 'ip', label: 'عنوان IP', icon: Network },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={kind === item.key}
                onClick={() => {
                  setKind(item.key)
                  setValue('')
                  reset()
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  kind === item.key ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <item.icon className="size-4" aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label htmlFor="domain-input" className="mb-2 block text-sm font-semibold">
          {kind === 'domain' ? 'اسم النطاق' : 'عنوان IP'}
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="domain-input"
            type="text"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={kind === 'domain' ? 'example.com' : '203.0.113.10'}
            className="field h-11 flex-1 text-start font-mono text-[13px]"
          />
          <button
            type="submit"
            disabled={pending || value.trim().length === 0}
            className="brand-gradient inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-[#04121f] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <ScanSearch className="size-4" aria-hidden="true" />
            {pending ? 'جارٍ الفحص…' : 'افحص السمعة'}
          </button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          يعتمد الفحص على Kaspersky OpenTIP للاستعلام عن سمعة {kind === 'domain' ? 'النطاق' : 'عنوان IP'}، إضافة إلى مؤشرات
          بنيوية للنطاقات. إذا لم يتوفر المصدر أو لم توجد بيانات فستظهر النتيجة «غير معروفة» وليست «سليمة».
        </p>
      </form>

      {pending && <LoadingBlock label="جارٍ الاستعلام عن Kaspersky OpenTIP…" />}
      {error && <ErrorNotice message={error} />}
      {report && <ScanResult report={report} savedNote={savedNote} />}
    </div>
  )
}
