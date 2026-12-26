'use client'

import { useState } from 'react'
import { Link2, ScanSearch } from 'lucide-react'
import { ScanResult } from '@/components/scan/scan-result'
import { ErrorNotice, LoadingBlock } from '@/components/ui-kit'
import { postJson, useScan } from '@/hooks/use-scan'
import type { ScanReport } from '@/lib/types'

export function UrlScanner({ initialUrl = '' }: { initialUrl?: string }) {
  const [value, setValue] = useState(initialUrl)
  const { report, error, pending, savedNote, run } = useScan()

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await run(async () => {
      const payload = await postJson<{ report: ScanReport }>('/api/scan/url', { url: value })
      return payload.report
    })
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="card-surface p-5 sm:p-6">
        <label htmlFor="url-input" className="mb-2 block text-sm font-semibold">
          الرابط المطلوب فحصه
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" aria-hidden="true" />
            <input
              id="url-input"
              type="text"
              inputMode="url"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="https://example.com/login"
              className="field ps-9 text-start font-mono text-[13px]"
            />
          </div>
          <button
            type="submit"
            disabled={pending || value.trim().length === 0}
            className="brand-gradient inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-[#04121f] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <ScanSearch className="size-4" aria-hidden="true" />
            {pending ? 'جارٍ الفحص…' : 'افحص الرابط'}
          </button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          لا يفتح حِرْز الرابط الذي تدخله ولا يرسل طلبات إلى النطاق مباشرة؛ يتم الاستعلام فقط عن سمعة الرابط في Kaspersky
          OpenTIP وURLhaus مع تحليل بنية الرابط محليًا. النتيجة غير القاطعة تظهر بوضوح ولا تُعتبر «آمنة».
        </p>
      </form>

      {pending && <LoadingBlock label="جارٍ الاستعلام عن Kaspersky وURLhaus…" />}
      {error && <ErrorNotice message={error} />}
      {report && <ScanResult report={report} savedNote={savedNote} />}
    </div>
  )
}
