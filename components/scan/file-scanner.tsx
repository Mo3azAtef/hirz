'use client'

import { useEffect, useRef, useState } from 'react'
import { FileUp, ScanSearch, UploadCloud, X } from 'lucide-react'
import { ScanResult } from '@/components/scan/scan-result'
import { ErrorNotice, LoadingBlock } from '@/components/ui-kit'
import { useScan } from '@/hooks/use-scan'
import type { ScanReport } from '@/lib/types'

const MAX_MB = 4
const FOLLOW_WINDOW_MS = 10 * 60 * 1000
const FOLLOW_RETRY_DELAY_MS = 4000

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} بايت`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`
  return `${(bytes / (1024 * 1024)).toFixed(2)} ميجابايت`
}

function formatElapsed(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function FileScanner() {
  const inputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [waitStartedAt, setWaitStartedAt] = useState<number | null>(null)
  const [waitElapsedSec, setWaitElapsedSec] = useState(0)
  const [followingUp, setFollowingUp] = useState(false)
  const { report, error, pending, savedNote, run, reset, setError } = useScan()

  useEffect(() => {
    if (waitStartedAt === null) return
    const tick = () => setWaitElapsedSec(Math.floor((Date.now() - waitStartedAt) / 1000))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [waitStartedAt])

  function pick(next: File | null) {
    reset()
    if (!next) {
      setFile(null)
      return
    }
    if (next.size > MAX_MB * 1024 * 1024) {
      setFile(null)
      setError(`حجم الملف يتجاوز الحد المسموح (${MAX_MB} ميجابايت).`)
      return
    }
    if (next.size === 0) {
      setFile(null)
      setError('الملف فارغ ولا يمكن فحصه.')
      return
    }
    setFile(next)
  }

  async function scan() {
    if (!file) return
    const controller = new AbortController()
    abortRef.current = controller
    const startedAt = Date.now()
    setWaitStartedAt(startedAt)
    setWaitElapsedSec(0)
    setFollowingUp(false)

    try {
      await run(async () => {
        let lastReport: ScanReport | null = null

        while (Date.now() - startedAt < FOLLOW_WINDOW_MS) {
          const formData = new FormData()
          formData.append('file', file)

          let response: Response
          try {
            response = await fetch('/api/scan/file', {
              method: 'POST',
              body: formData,
              signal: controller.signal,
            })
          } catch (err) {
            if (lastReport) return lastReport
            if (err instanceof Error && err.name === 'AbortError') {
              throw new Error('تم إيقاف انتظار نتيجة الفحص.')
            }
            throw new Error('تعذر الوصول إلى الخدمة أثناء فحص الملف. حاول مرة أخرى.')
          }

          const payload = await response.json().catch(() => ({}))
          if (!response.ok) {
            if (lastReport && response.status === 429) return lastReport
            throw new Error(payload.error || 'تعذر فحص الملف. حاول مرة أخرى.')
          }

          lastReport = payload.report as ScanReport
          if (lastReport.verdict !== 'scan_in_progress') return lastReport

          // Kaspersky is still analysing: keep the scan open and ask again until a final verdict arrives.
          setFollowingUp(true)
          await new Promise((resolve) => setTimeout(resolve, FOLLOW_RETRY_DELAY_MS))
        }

        if (lastReport) return lastReport
        throw new Error('تعذر فحص الملف. حاول مرة أخرى.')
      })
    } finally {
      abortRef.current = null
      setWaitStartedAt(null)
      setWaitElapsedSec(0)
      setFollowingUp(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="card-surface p-5 sm:p-6">
        <div
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            const dropped = event.dataTransfer.files?.[0] ?? null
            pick(dropped)
          }}
          className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragging ? 'border-primary bg-primary/10' : 'border-border bg-surface-1/40 hover:border-white/20'
          }`}
        >
          <span className="mb-3 flex size-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
            <UploadCloud className="size-7" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold">اسحب الملف إلى هنا أو اختره من جهازك</p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            الحد الأقصى {MAX_MB} ميجابايت. يُرفع الملف كاملًا إلى Kaspersky OpenTIP لفحصه، ولا يُخزَّن على خادم حِرْز.
          </p>
          <input
            ref={inputRef}
            id="file-input"
            type="file"
            className="sr-only"
            onChange={(event) => pick(event.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2/70 px-4 py-2 text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary"
          >
            <FileUp className="size-4" aria-hidden="true" /> اختيار ملف
          </button>
        </div>

        {file && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-1/60 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium" dir="ltr">
                {file.name}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatSize(file.size)} · النوع المعلن: {file.type || 'غير محدد'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  pick(null)
                  if (inputRef.current) inputRef.current.value = ''
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden="true" /> إزالة
              </button>
              <button
                type="button"
                onClick={scan}
                disabled={pending}
                className="brand-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-[#04121f] transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <ScanSearch className="size-4" aria-hidden="true" />
                {pending ? 'جارٍ الفحص…' : 'افحص الملف'}
              </button>
            </div>
          </div>
        )}

        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          ملاحظة: تُرفع الملفات كاملةً إلى <span className="text-foreground">Kaspersky OpenTIP</span> لفحصها، مع تحليل
          بنيوي محلي للنوع الحقيقي والامتداد. تصنيف الملفات الجديدة قد يتأخر دقائق، لذلك يتابع حِرْز الفحص تلقائيًا حتى
          صدور النتيجة النهائية (حتى 10 دقائق)، وعدم وجود تصنيف نهائي لا يعني أن الملف آمن.
        </p>
      </div>

      {pending && (
        <LoadingBlock
          label={
            followingUp
              ? `جارٍ متابعة فحص الملف لدى Kaspersky حتى تصدر النتيجة النهائية… (مضى ${formatElapsed(waitElapsedSec)})`
              : 'جارٍ رفع الملف إلى Kaspersky وانتظار نتيجة الفحص…'
          }
        />
      )}
      {pending && followingUp && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-verdict-medium/40 hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden="true" /> إيقاف الانتظار وعرض الحالة الحالية
          </button>
        </div>
      )}
      {error && <ErrorNotice message={error} />}
      {report && <ScanResult report={report} savedNote={savedNote} />}
    </div>
  )
}
