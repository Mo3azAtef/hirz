'use client'

import { useCallback, useState } from 'react'
import { saveScan } from '@/lib/client/save-scan'
import type { ScanReport } from '@/lib/types'

export function useScan() {
  const [report, setReport] = useState<ScanReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [savedNote, setSavedNote] = useState<string | undefined>(undefined)

  const persist = useCallback(async (next: ScanReport, options?: { silent?: boolean }) => {
    const result = await saveScan(next)
    if (options?.silent) {
      setSavedNote(undefined)
      return result
    }
    if (result === 'saved') setSavedNote('تم حفظ النتيجة في سجلك')
    else if (result === 'guest') setSavedNote('سجّل الدخول لحفظ النتائج في سجلك')
    else setSavedNote('تعذر حفظ النتيجة، لكنها ظاهرة أمامك')
    return result
  }, [])

  const run = useCallback(
    async (task: () => Promise<ScanReport>) => {
      setPending(true)
      setError(null)
      setReport(null)
      setSavedNote(undefined)
      try {
        const next = await task()
        setReport(next)
        void persist(next)
        return next
      } catch (err) {
        setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع. حاول مرة أخرى.')
        return null
      } finally {
        setPending(false)
      }
    },
    [persist],
  )

  const reset = useCallback(() => {
    setReport(null)
    setError(null)
    setSavedNote(undefined)
  }, [])

  return { report, error, pending, savedNote, run, reset, setError, setReport, persist }
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || 'تعذر إكمال الطلب. حاول مرة أخرى.')
  }
  return payload as T
}
