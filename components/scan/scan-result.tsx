import { AlertTriangle, CheckCircle2, CircleAlert, CircleHelp, Clock, Database, ExternalLink, ShieldQuestion } from 'lucide-react'
import { CopyButton } from '@/components/ui-kit'
import { SeverityBadge } from '@/components/verdict-badge'
import { verdictLabel, verdictTone } from '@/lib/verdict-labels'
import type { ScanReport } from '@/lib/types'

function SourceStatus({ status }: { status: string }) {
  if (status === 'ok') {
    return (
      <span className="inline-flex items-center gap-1 text-verdict-safe">
        <CheckCircle2 className="size-3.5" aria-hidden="true" /> تم الاستعلام
      </span>
    )
  }
  if (status === 'not_found') {
    return (
      <span className="inline-flex items-center gap-1 text-verdict-medium">
        <CircleHelp className="size-3.5" aria-hidden="true" /> لا توجد نتيجة
      </span>
    )
  }
  if (status === 'not_configured') {
    return (
      <span className="inline-flex items-center gap-1 text-verdict-unknown">
        <ShieldQuestion className="size-3.5" aria-hidden="true" /> غير مهيأ
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-verdict-critical">
      <CircleAlert className="size-3.5" aria-hidden="true" /> خطأ في المصدر
    </span>
  )
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-start sm:gap-4">
      <dt className="w-40 shrink-0 text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-sm text-foreground">{children}</dd>
    </div>
  )
}

export function ScanResult({ report, savedNote }: { report: ScanReport; savedNote?: string }) {
  const meta = report.meta ?? {}
  const sha256 = typeof meta.sha256 === 'string' ? meta.sha256 : null
  const sha1 = typeof meta.sha1 === 'string' ? meta.sha1 : null
  const formattedDate = new Date(report.createdAt).toLocaleString('ar-SA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const showPreliminaryNotice =
    report.type === 'file' && (report.verdict === 'unknown' || report.verdict === 'scan_in_progress')

  return (
    <section aria-live="polite" className="card-surface overflow-hidden">
      <div className="border-b border-border px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">نتيجة الفحص</p>
            <h2 className={`mt-1 text-xl font-bold sm:text-2xl ${verdictTone(report.severity)}`}>
              {verdictLabel(report.verdict, report.type)}
            </h2>
            <p className="mt-1 break-all text-sm text-muted-foreground" dir="ltr">
              {report.target}
            </p>
          </div>
          <SeverityBadge severity={report.severity} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden="true" /> {formattedDate}
          </span>
          <span className="inline-flex items-center gap-1">
            <Database className="size-3.5" aria-hidden="true" /> المصدر: {report.source}
          </span>
          {savedNote && <span className="text-primary">{savedNote}</span>}
        </div>
      </div>

      {showPreliminaryNotice && (
        <div className="flex items-start gap-3 border-b border-border bg-muted/40 px-5 py-4 sm:px-6">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-verdict-medium" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">فحص أولي غير مكتمل:</span> لم يصدر تصنيف نهائي لهذا الملف من
            Kaspersky بعد، لذلك عدم ظهور تهديدات حتى الآن لا يعني أن الملف آمن. للتأكد أكثر، افحص الملف ببرنامج حماية
            محدّث على جهازك قبل فتحه.
          </p>
        </div>
      )}

      <div className="grid gap-0 divide-y divide-border lg:grid-cols-5 lg:divide-x lg:divide-x-reverse lg:divide-y-0">
        <div className="space-y-5 p-5 sm:p-6 lg:col-span-3">
          <div>
            <h3 className="mb-2 text-sm font-semibold">الأسباب والمؤشرات</h3>
            {report.reasons.length === 0 ? (
              <p className="text-sm text-muted-foreground">لم تُرجع المصادر تفاصيل إضافية.</p>
            ) : (
              <ul className="space-y-2">
                {report.reasons.map((reason, index) => (
                  <li key={index} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">التوصيات</h3>
            <ul className="space-y-2">
              {report.recommendations.map((item, index) => (
                <li key={index} className="flex gap-2 text-sm leading-relaxed text-foreground/90">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-5 p-5 sm:p-6 lg:col-span-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold">المصادر التي تم الاستعلام عنها</h3>
            <ul className="space-y-2.5">
              {report.sources.map((source, index) => (
                <li key={`${source.source}-${index}`} className="rounded-xl border border-border bg-surface-1/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{source.label}</span>
                    <SourceStatus status={source.status} />
                  </div>
                  {source.detail && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{source.detail}</p>}
                  {source.status === 'ok' && source.verdict && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      تصنيف المصدر: <span className="text-foreground">{verdictLabel(String(source.verdict))}</span>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-1 text-sm font-semibold">تفاصيل</h3>
            <dl className="divide-y divide-border/70 text-sm">
              {sha256 && (
                <MetaRow label="SHA-256">
                  <span className="block font-mono text-xs leading-relaxed break-all" dir="ltr">
                    {sha256}
                  </span>
                  <div className="mt-2">
                    <CopyButton value={sha256} label="نسخ البصمة" />
                  </div>
                </MetaRow>
              )}
              {sha1 && (
                <MetaRow label="SHA-1">
                  <span className="font-mono text-xs break-all" dir="ltr">
                    {sha1}
                  </span>
                </MetaRow>
              )}
              {typeof meta.fileName === 'string' && <MetaRow label="اسم الملف">{meta.fileName}</MetaRow>}
              {typeof meta.detectedType === 'string' && <MetaRow label="النوع الحقيقي">{meta.detectedType}</MetaRow>}
              {typeof meta.declaredType === 'string' && <MetaRow label="النوع المعلن">{meta.declaredType}</MetaRow>}
              {typeof meta.size === 'number' && <MetaRow label="الحجم">{(meta.size / 1024).toFixed(1)} كيلوبايت</MetaRow>}
              {typeof meta.hostname === 'string' && (
                <MetaRow label="النطاق">
                  <span dir="ltr">{meta.hostname}</span>
                </MetaRow>
              )}
              {typeof meta.kasperskyScanState === 'string' && meta.kasperskyScanState && (
                <MetaRow label="مرحلة الفحص">
                  {{
                    complete: 'مكتمل',
                    in_progress: 'قيد الفحص في Kaspersky',
                    not_started: 'لم يبدأ',
                    unknown: 'غير معروف',
                  }[meta.kasperskyScanState] ?? meta.kasperskyScanState}
                </MetaRow>
              )}
              {typeof meta.zone === 'string' && meta.zone && <MetaRow label="منطقة Kaspersky">{meta.zone}</MetaRow>}
              {typeof meta.kasperskyZone === 'string' && meta.kasperskyZone && (
                <MetaRow label="منطقة Kaspersky">{meta.kasperskyZone}</MetaRow>
              )}
              {typeof meta.category === 'string' && meta.category && <MetaRow label="التصنيف">{meta.category}</MetaRow>}
              {typeof meta.kasperskyCategory === 'string' && meta.kasperskyCategory && (
                <MetaRow label="التصنيف">{meta.kasperskyCategory}</MetaRow>
              )}
              {typeof meta.lastSeen === 'string' && meta.lastSeen && <MetaRow label="آخر ظهور">{meta.lastSeen}</MetaRow>}
            </dl>
          </div>

          <div className="rounded-xl border border-border bg-surface-1/40 p-3 text-xs leading-relaxed text-muted-foreground">
            <p className="mb-1 font-medium text-foreground/90">حدود النتيجة</p>
            <p>{String(meta.note || 'النتيجة مساعدة للتوعية ولا تكفي وحدها للحكم على السلامة. عدم وجود تهديد معروف لا يعني أن العنصر آمن تمامًا.')}</p>
            <a
              href="/how-it-works"
              className="mt-2 inline-flex items-center gap-1 text-primary hover:underline"
            >
              كيف يعمل حِرْز؟ <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
