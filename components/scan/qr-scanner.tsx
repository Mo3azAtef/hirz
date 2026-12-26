'use client'

import { useEffect, useRef, useState } from 'react'
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser'
import { Camera, ImageUp, QrCode, RotateCcw, Square } from 'lucide-react'
import { ScanResult } from '@/components/scan/scan-result'
import { ErrorNotice, LoadingBlock } from '@/components/ui-kit'
import { postJson, useScan } from '@/hooks/use-scan'
import type { ScanReport } from '@/lib/types'

function looksLikeHttpUrl(value: string) {
  return /^https?:\/\/[^\s]+$/i.test(value.trim())
}

export function QrScanner() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const readerRef = useRef<BrowserQRCodeReader | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [decoded, setDecoded] = useState<string | null>(null)
  const [decodeError, setDecodeError] = useState<string | null>(null)
  const { report, error, pending, savedNote, run, reset, setError } = useScan()

  function getReader() {
    if (!readerRef.current) readerRef.current = new BrowserQRCodeReader()
    return readerRef.current
  }

  function stopCamera() {
    controlsRef.current?.stop()
    controlsRef.current = null
    setCameraOn(false)
  }

  useEffect(() => {
    return () => {
      controlsRef.current?.stop()
      controlsRef.current = null
    }
  }, [])

  async function handleDecoded(raw: string) {
    setDecoded(raw)
    setDecodeError(null)
    reset()

    if (!looksLikeHttpUrl(raw)) {
      return
    }

    await run(async () => {
      const payload = await postJson<{ report: ScanReport }>('/api/scan/url', { url: raw })
      return { ...payload.report, type: 'qr', targetDetail: 'رابط مستخرج من رمز QR' }
    })
  }

  async function onFileSelected(file: File | undefined) {
    if (!file) return
    stopCamera()
    setDecoded(null)
    setDecodeError(null)
    reset()
    if (!file.type.startsWith('image/')) {
      setDecodeError('الرجاء اختيار صورة (PNG أو JPG أو WebP).')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setDecodeError('حجم الصورة يتجاوز 8 ميجابايت.')
      return
    }
    const objectUrl = URL.createObjectURL(file)
    setPreview(objectUrl)
    try {
      const result = await getReader().decodeFromImageUrl(objectUrl)
      await handleDecoded(result.getText())
    } catch {
      setDecodeError('لم نعثر على رمز QR واضح في الصورة. جرّب صورة أوضح أو اقرأ الرمز بالكاميرا.')
    }
  }

  async function startCamera() {
    setDecodeError(null)
    setDecoded(null)
    reset()
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setDecodeError('المتصفح لا يدعم الوصول إلى الكاميرا. استخدم رفع صورة QR بدلًا من ذلك.')
        return
      }
      setCameraOn(true)
      const controls = await getReader().decodeFromVideoDevice(undefined, videoRef.current!, (result) => {
        if (result) {
          stopCamera()
          void handleDecoded(result.getText())
        }
      })
      controlsRef.current = controls
    } catch (err) {
      stopCamera()
      const name = (err as { name?: string })?.name
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setDecodeError('تم رفض إذن الكاميرا. يمكنك السماح بالكاميرا من إعدادات المتصفح أو رفع صورة QR.')
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setDecodeError('لم نجد كاميرا متاحة على هذا الجهاز. ارفع صورة QR بدلًا من ذلك.')
      } else {
        setDecodeError('تعذر تشغيل الكاميرا. جرّب رفع صورة QR.')
      }
    }
  }

  function resetAll() {
    stopCamera()
    setPreview(null)
    setDecoded(null)
    setDecodeError(null)
    reset()
    if (fileRef.current) fileRef.current.value = ''
  }

  const isUrl = decoded ? looksLikeHttpUrl(decoded) : false

  return (
    <div className="space-y-6">
      <div className="card-surface p-5 sm:p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-surface-1/40 px-6 py-8 text-center">
            <span className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
              <ImageUp className="size-6" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold">رفع صورة رمز QR</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              صورة لقطة شاشة أو صورة ملصق QR بحجم أقصى 8 ميجابايت. تُقرأ الصورة داخل متصفحك ولا تُرفع إلى الخادم.
            </p>
            <input
              ref={fileRef}
              id="qr-file"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => void onFileSelected(event.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2/70 px-4 py-2 text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary"
            >
              <ImageUp className="size-4" aria-hidden="true" /> اختيار صورة
            </button>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-surface-1/40 px-6 py-8 text-center">
            <span className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
              <Camera className="size-6" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold">قراءة الرمز بالكاميرا</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              نطلب إذن الكاميرا عند البدء، ولا يتم حفظ أو إرسال أي صورة من الكاميرا.
            </p>
            {cameraOn ? (
              <button
                type="button"
                onClick={stopCamera}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-verdict-critical/40 bg-verdict-critical/10 px-4 py-2 text-sm font-medium text-verdict-critical"
              >
                <Square className="size-4" aria-hidden="true" /> إيقاف الكاميرا
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startCamera()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2/70 px-4 py-2 text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary"
              >
                <Camera className="size-4" aria-hidden="true" /> تشغيل الكاميرا
              </button>
            )}
          </div>
        </div>

        {(cameraOn || preview) && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {cameraOn && (
              <div className="overflow-hidden rounded-2xl border border-border bg-black">
                <video ref={videoRef} className="aspect-square w-full object-cover" muted playsInline aria-label="معاينة الكاميرا لقراءة رمز QR" />
              </div>
            )}
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="صورة رمز QR المختارة" className="aspect-square w-full rounded-2xl border border-border bg-black object-contain" />
            )}
          </div>
        )}

        {decodeError && (
          <div className="mt-4">
            <ErrorNotice message={decodeError} />
          </div>
        )}
      </div>

      {decoded && (
        <section aria-live="polite" className="card-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <QrCode className="size-4 text-primary" aria-hidden="true" /> المحتوى المستخرج من الرمز
            </h2>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" /> فحص رمز آخر
            </button>
          </div>
          {isUrl ? (
            <>
              <p className="mt-2 text-xs text-muted-foreground">
                الرمز يحتوي على رابط. لم يُفتح الرابط تلقائيًا؛ تم تمريره إلى فحص السمعة أدناه.
              </p>
              <p className="mt-2 rounded-xl border border-border bg-background/60 px-3 py-2 font-mono text-xs break-all text-foreground" dir="ltr">
                {decoded}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-xs leading-relaxed text-verdict-medium">
                الرمز يحتوي على بيانات نصية وليس رابطًا. لا تنفّذ هذه البيانات أو تلصقها في تطبيقاتك دون التأكد من مصدرها.
              </p>
              <p className="mt-2 max-h-40 overflow-auto rounded-xl border border-border bg-background/60 px-3 py-2 font-mono text-xs break-all whitespace-pre-wrap text-muted-foreground scroll-slim" dir="ltr">
                {decoded}
              </p>
            </>
          )}
        </section>
      )}

      {pending && <LoadingBlock label="جارٍ فحص الرابط المستخرج…" />}
      {error && <ErrorNotice message={error} />}
      {report && <ScanResult report={report} savedNote={savedNote} />}
    </div>
  )
}
