'use client'

import { useRef, useState } from 'react'
import exifr from 'exifr'
import {
  FileText,
  Image as ImageIcon,
  Info,
  Link2,
  Newspaper,
  ScanSearch,
  ShieldAlert,
  Upload,
} from 'lucide-react'
import { FactReport, type FactReportData } from '@/components/fact-check/fact-report'
import { ScanResult } from '@/components/scan/scan-result'
import { ErrorNotice, LoadingBlock } from '@/components/ui-kit'
import { postJson } from '@/hooks/use-scan'
import { createClient } from '@/lib/supabase/client'
import type { ScanReport } from '@/lib/types'

type Tab = 'text' | 'link' | 'image'

interface FactCheckPayload {
  aiAvailable: boolean
  message?: string
  code?: string
  provider?: string
  model?: string
  report?: FactReportData
  linkReport?: ScanReport | null
}

export function FactChecker() {
  const [tab, setTab] = useState<Tab>('text')
  const [text, setText] = useState('')
  const [link, setLink] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aiMessage, setAiMessage] = useState<string | null>(null)
  const [fact, setFact] = useState<FactReportData | null>(null)
  const [linkReport, setLinkReport] = useState<ScanReport | null>(null)
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const [providerLabel, setProviderLabel] = useState<string | null>(null)

  async function saveFact(input: string, mode: Tab, report: FactReportData, provider?: string, model?: string) {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setSavedNote('سجّل الدخول لحفظ نتائج التحقق في سجلك')
        return
      }
      const { error: insertError } = await supabase.from('fact_checks').insert({
        user_id: user.id,
        input_kind: mode === 'link' ? 'url' : 'text',
        input_excerpt: input.slice(0, 500),
        verdict: report.verdict,
        confidence: report.confidence,
        report: report as unknown as Record<string, unknown>,
        sources: report.sources,
        provider: provider ? `${provider}${model ? ` / ${model}` : ''}` : null,
      })
      setSavedNote(insertError ? 'تعذر حفظ النتيجة في سجلك' : 'تم حفظ نتيجة التحقق في سجلك')
    } catch {
      setSavedNote('تعذر حفظ النتيجة في سجلك')
    }
  }

  async function submit(mode: 'text' | 'link') {
    const input = mode === 'link' ? link.trim() : text.trim()
    if (input.length < 5) {
      setError(mode === 'link' ? 'أدخل رابط الخبر أولًا.' : 'أدخل نص الادعاء أولًا (5 أحرف على الأقل).')
      return
    }
    setPending(true)
    setError(null)
    setAiMessage(null)
    setFact(null)
    setLinkReport(null)
    setSavedNote(null)
    setProviderLabel(null)

    try {
      const payload = await postJson<FactCheckPayload>('/api/fact-check', { input, mode })
      if (payload.linkReport) setLinkReport(payload.linkReport)

      if (payload.aiAvailable && payload.report) {
        setFact(payload.report)
        if (payload.provider) {
          setProviderLabel(`${payload.provider}${payload.model ? ` / ${payload.model}` : ''}`)
        }
        void saveFact(input, mode, payload.report, payload.provider, payload.model)
      } else {
        setAiMessage(
          payload.message ||
            'خدمة التحقق بالذكاء الاصطناعي والبحث على الويب غير مهيأة حاليًا. أضف OPENROUTER_API_KEY على الخادم لتفعيلها.',
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إكمال عملية التحقق. حاول مرة أخرى.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="card-surface p-5 sm:p-6">
        <div className="mb-4 inline-flex flex-wrap rounded-xl border border-border bg-surface-1/60 p-1" role="tablist" aria-label="نوع المحتوى للتحقق">
          {(
            [
              { key: 'text', label: 'نص خبر أو ادعاء', icon: FileText },
              { key: 'link', label: 'رابط خبر', icon: Link2 },
              { key: 'image', label: 'صورة وبياناتها', icon: ImageIcon },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              onClick={() => {
                setTab(item.key)
                setError(null)
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                tab === item.key ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <item.icon className="size-4" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'text' && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void submit('text')
            }}
          >
            <label htmlFor="claim-text" className="mb-2 block text-sm font-semibold">
              الصق الخبر أو المنشور أو الادعاء
            </label>
            <textarea
              id="claim-text"
              rows={6}
              maxLength={6000}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="مثال: «وزارة الصحة تعلن تعليق الدوام غدًا في جميع المدارس بسبب موجة برد»…"
              className="field min-h-36 resize-y leading-relaxed"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
                يفكّك حِرْز الادعاء إلى عبارات قابلة للتحقق، ويبحث على الويب (أخبار Google وويكيبيديا وBing) للحصول على مصادر
                حديثة، ثم يحلّلها نموذج ذكاء اصطناعي ويصنّف النتيجة ويُرفق روابطها. لا يُخترع أي مصدر عند غياب الدليل.
              </p>
              <button
                type="submit"
                disabled={pending || text.trim().length < 5}
                className="brand-gradient inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-[#04121f] disabled:opacity-50"
              >
                <Newspaper className="size-4" aria-hidden="true" />
                {pending ? 'جارٍ التحقق…' : 'تحقّق من الادعاء'}
              </button>
            </div>
          </form>
        )}

        {tab === 'link' && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void submit('link')
            }}
          >
            <label htmlFor="claim-link" className="mb-2 block text-sm font-semibold">
              رابط الخبر أو المنشور
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="claim-link"
                type="text"
                dir="ltr"
                inputMode="url"
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="https://example.com/news/article"
                className="field h-11 flex-1 text-start font-mono text-[13px]"
              />
              <button
                type="submit"
                disabled={pending || link.trim().length < 8}
                className="brand-gradient inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-[#04121f] disabled:opacity-50"
              >
                <ScanSearch className="size-4" aria-hidden="true" />
                {pending ? 'جارٍ التحقق…' : 'افحص الرابط والادعاء'}
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              يُفحص سمعة الرابط أولًا (Kaspersky OpenTIP وURLhaus + تحليل بنيوي)، ثم يُبحث عن الادعاء في مصادر مستقلة. سلامة الرابط
              لا تعني صدق الخبر، وضعف سمعته لا تعني تلقائيًا أن كل ما فيه مزيف — لذلك يُعرض كل منهما منفصلًا.
            </p>
          </form>
        )}

        {tab === 'image' && <ImageMetadataCheck />}
      </div>

      {pending && <LoadingBlock label="جارٍ البحث على الويب ومقارنة المصادر… قد يستغرق ذلك حتى دقيقة" />}
      {error && <ErrorNotice message={error} />}

      {aiMessage && (
        <div className="rounded-2xl border border-verdict-medium/30 bg-verdict-medium/[0.08] p-4 text-sm leading-relaxed text-verdict-medium">
          <p className="flex items-start gap-2 font-semibold">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> التحقق بالبحث الآلي غير متاح الآن
          </p>
          <p className="mt-1.5 text-muted-foreground">{aiMessage}</p>
          {tab === 'link' && linkReport && (
            <p className="mt-1.5 text-muted-foreground">تم مع ذلك إكمال فحص سمعة الرابط والنتيجة ظاهرة أدناه.</p>
          )}
          <div className="mt-3 rounded-xl border border-border bg-background/50 p-3 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground">كيف تتحقق يدويًا حتى ذلك الحين؟</p>
            <ol className="mt-1.5 list-decimal space-y-1 ps-4">
              <li>ابحث عن الجملة الأساسية للخبر في محرك البحث وتحقّق من وجود أكثر من مصدر مستقل.</li>
              <li>افتح الموقع الرسمي للجهة المذكورة وتأكد من صدور التصريح منه.</li>
              <li>قارن تاريخ النشر بتاريخ الحدث؛ الأخبار القديمة تُعاد نشرها كثيرًا خارج السياق.</li>
              <li>ابحث عن الصور المرفقة بالخبر عبر البحث العكسي للصور.</li>
            </ol>
          </div>
        </div>
      )}

      {fact && (
        <>
          {providerLabel && (
            <p className="text-[11px] text-muted-foreground">
              نُفّذ التحقق بواسطة: {providerLabel}
              {savedNote ? ` · ${savedNote}` : ''}
            </p>
          )}
          <FactReport report={fact} />
        </>
      )}

      {linkReport && !fact && <ScanResult report={linkReport} />}
      {linkReport && fact && (
        <div>
          <h3 className="mb-2 mt-2 text-sm font-semibold text-muted-foreground">فحص سمعة الرابط (منفصل عن حكم الخبر)</h3>
          <ScanResult report={linkReport} />
        </div>
      )}
    </div>
  )
}

function ImageMetadataCheck() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [metadata, setMetadata] = useState<Record<string, string> | null>(null)
  const [gps, setGps] = useState<{ latitude: number; longitude: number } | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  async function inspect(file: File | undefined) {
    if (!file) return
    setFileName(file.name)
    setMetadata(null)
    setGps(null)
    setStatus(null)
    setChecking(true)
    if (preview) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(file))

    try {
      const parsed = (await exifr.parse(file, {
        tiff: true,
        exif: true,
        gps: true,
        xmp: false,
        icc: false,
      })) as Record<string, unknown> | undefined

      if (!parsed || Object.keys(parsed).length === 0) {
        setStatus('لا تحتوي الصورة على بيانات وصفية (EXIF) قابلة للقراءة. قد تكون مُلتقطة من لقطة شاشة أو أُزيلت بياناتها عبر تطبيق محادثة أو ضغط.')
        return
      }

      const pick = (key: string) => {
        const value = parsed[key]
        if (value === undefined || value === null) return null
        if (value instanceof Date) return value.toISOString().replace('T', ' ').slice(0, 19)
        if (typeof value === 'object') return null
        return String(value)
      }

      const fields: Array<[string, string]> = [
        ['تاريخ الالتقاط Original DateTime', pick('DateTimeOriginal') || pick('CreateDate') || ''],
        ['تاريخ التعديل Modify Date', pick('ModifyDate') || pick('DateTimeDigitized') || ''],
        ['الشركة المصنّعة Make', pick('Make') || ''],
        ['الطراز Model', pick('Model') || ''],
        ['البرنامج Software', pick('Software') || ''],
        ['الأبعاد', pick('ExifImageWidth') && pick('ExifImageHeight') ? `${pick('ExifImageWidth')} × ${pick('ExifImageHeight')}` : ''],
        ['الكاميرا/الفريد', pick('ImageUniqueID') || pick('BodySerialNumber') || ''],
        ['المدينة/الدولة (XMP)', pick('City') || pick('Country') || ''],
      ]

      const result: Record<string, string> = {}
      for (const [label, value] of fields) if (value) result[label] = value
      setMetadata(result)

      try {
        const coords = await exifr.gps(file)
        if (coords && typeof coords.latitude === 'number' && typeof coords.longitude === 'number') {
          setGps({ latitude: coords.latitude, longitude: coords.longitude })
        }
      } catch {
        // GPS block absent
      }
    } catch {
      setStatus('تعذر قراءة البيانات الوصفية من هذه الصورة. قد تكون الصيغة غير مدعومة أو البيانات تالفة.')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div>
      <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
        اقرأ البيانات الوصفية (EXIF) للصورة: تاريخ الإنشاء، نوع الكاميرا، البرنامج المستخدم، وإحداثيات الموقع إن وُجدت. تُقرأ
        الصورة بالكامل داخل متصفحك ولا تُرفع إلى الخادم.
      </p>
      <input
        ref={fileRef}
        id="exif-file"
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => void inspect(event.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2/70 px-4 py-2.5 text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary"
      >
        <Upload className="size-4" aria-hidden="true" /> اختر صورة لفحص بياناتها
      </button>

      {checking && (
        <div className="mt-4">
          <LoadingBlock label="جارٍ قراءة بيانات الصورة الوصفية…" />
        </div>
      )}

      {fileName && preview && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border bg-background/50 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt={`معاينة الصورة المختارة: ${fileName}`} className="max-h-72 w-full rounded-xl object-contain" />
            <p className="mt-2 truncate px-2 pb-1 text-xs text-muted-foreground" dir="ltr">
              {fileName}
            </p>
          </div>
          <div className="space-y-3">
            {status && (
              <p className="flex items-start gap-2 rounded-xl border border-border bg-surface-1/50 p-3 text-xs leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" /> {status}
              </p>
            )}
            {metadata && Object.keys(metadata).length > 0 && (
              <dl className="divide-y divide-border rounded-2xl border border-border bg-surface-1/50 px-3.5">
                {Object.entries(metadata).map(([label, value]) => (
                  <div key={label} className="flex flex-col gap-0.5 py-2.5 text-sm sm:flex-row sm:justify-between sm:gap-4">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="break-all font-mono text-xs text-foreground" dir="ltr">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {gps && (
              <div className="rounded-xl border border-verdict-medium/30 bg-verdict-medium/10 p-3 text-sm">
                <p className="font-medium text-verdict-medium">الصورة تحتوي إحداثيات موقع مضمّنة</p>
                <p className="mt-1 font-mono text-xs text-foreground/90" dir="ltr">
                  {gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  نشر مثل هذه الصورة قد يكشف موقع التصوير أو منزلك. أزل بيانات الموقع من إعدادات الكاميرا أو عبر تطبيق يعيد حفظ
                  الصورة دون بيانات وصفية.
                </p>
              </div>
            )}
            <div className="rounded-xl border border-border bg-surface-1/40 p-3 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">حدود هذا الفحص</p>
              <p className="mt-1">
                البيانات الوصفية يمكن حذفها أو تعديلها بسهولة، لذا وجودها أو غيابها لا يثبت أصالة الصورة. التحليل المتقدم
                للصور والفيديو (مثل كشف التزييف العميق) غير مفعّل في هذه النسخة، ولن نعرض نتيجة وهمية عند عدم توفّر مزوّد
                متخصص موثوق.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
