import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CircleHelp,
  ExternalLink,
  Gauge,
  Info,
  Link2,
  Scale,
  Share2,
  ShieldQuestion,
  XCircle,
} from 'lucide-react'
import { RichText } from '@/components/rich-text'

export interface FactEvidence {
  point: string
  source_title?: string
  source_url?: string
  source_date?: string
}

export interface FactSource {
  title: string
  publisher?: string
  url: string
  published_at?: string
  role?: string
  checked_at?: string
}

export interface FactReportData {
  verdict: string
  verdictLabel: string
  claimSummary: string
  explanation: string
  keyClaims: string[]
  supportingEvidence: FactEvidence[]
  opposingEvidence: FactEvidence[]
  sources: FactSource[]
  datesNote: string
  confidence: number
  limitations: string
  sharingAdvice: string
  checkedAt: string
}

const VERDICT_STYLE: Record<string, { icon: typeof CheckCircle2; className: string }> = {
  true: { icon: CheckCircle2, className: 'text-verdict-safe' },
  partly_true: { icon: Scale, className: 'text-verdict-medium' },
  misleading: { icon: AlertTriangle, className: 'text-verdict-high' },
  false: { icon: XCircle, className: 'text-verdict-critical' },
  unproven: { icon: CircleHelp, className: 'text-verdict-unknown' },
  outdated: { icon: CalendarClock, className: 'text-verdict-medium' },
  needs_more_evidence: { icon: ShieldQuestion, className: 'text-verdict-low' },
}

function EvidenceList({ items, tone }: { items: FactEvidence[]; tone: 'support' | 'oppose' }) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
        {tone === 'support' ? 'لم تُذكر أدلة مؤيدة في نتائج البحث.' : 'لم تُذكر أدلة معارضة في نتائج البحث.'}
      </p>
    )
  }
  return (
    <ul className="space-y-2.5">
      {items.map((item, index) => (
        <li
          key={index}
          className={`rounded-xl border p-3 text-sm leading-relaxed ${
            tone === 'support' ? 'border-verdict-safe/20 bg-verdict-safe/[0.05]' : 'border-verdict-critical/20 bg-verdict-critical/[0.05]'
          }`}
        >
          <p className="text-foreground/90">{item.point}</p>
          {(item.source_title || item.source_url) && (
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {item.source_url ? (
                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <Link2 className="size-3" aria-hidden="true" />
                  {item.source_title || item.source_url}
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              ) : (
                item.source_title
              )}
              {item.source_date && <span>· {item.source_date}</span>}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

export function FactReport({ report, linkReportSlot }: { report: FactReportData; linkReportSlot?: React.ReactNode }) {
  const style = VERDICT_STYLE[report.verdict] ?? VERDICT_STYLE.needs_more_evidence
  const Icon = style.icon
  const checkedAt = new Date(report.checkedAt).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <div className="space-y-5">
      <section className="card-surface print-surface overflow-hidden" aria-live="polite">
        <div className="border-b border-border p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">تقرير التحقق من المعلومات</p>
              <h2 className={`mt-1 flex items-center gap-2.5 text-2xl font-bold ${style.className}`}>
                <Icon className="size-7 shrink-0" aria-hidden="true" />
                {report.verdictLabel}
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/90">{report.claimSummary}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">تاريخ التحقق: {checkedAt}</p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-1/60 px-4 py-3">
              <Gauge className="size-5 text-primary" aria-hidden="true" />
              <div>
                <p className="text-[11px] text-muted-foreground">درجة الثقة</p>
                <p className="text-lg font-bold leading-tight">{report.confidence}%</p>
              </div>
            </div>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`درجة الثقة ${report.confidence} بالمئة`}>
            <div className="h-full rounded-full brand-gradient" style={{ width: `${Math.max(3, report.confidence)}%` }} />
          </div>
        </div>

        <div className="grid gap-0 divide-y divide-border lg:grid-cols-5 lg:divide-x lg:divide-x-reverse lg:divide-y-0">
          <div className="space-y-5 p-5 sm:p-6 lg:col-span-3">
            <div>
              <h3 className="mb-2 text-sm font-semibold">لماذا هذه النتيجة؟</h3>
              <RichText content={report.explanation} />
            </div>

            {report.keyClaims.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold">الادعاءات التي فُكّك إليها النص</h3>
                <ul className="space-y-1.5">
                  {report.keyClaims.map((claim, index) => (
                    <li key={index} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                      <span className="mt-1 font-mono text-xs text-primary">{index + 1}.</span>
                      <span>{claim}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-verdict-safe">
                  <CheckCircle2 className="size-4" aria-hidden="true" /> أدلة مؤيدة
                </h3>
                <EvidenceList items={report.supportingEvidence} tone="support" />
              </div>
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-verdict-critical">
                  <XCircle className="size-4" aria-hidden="true" /> أدلة معارضة
                </h3>
                <EvidenceList items={report.opposingEvidence} tone="oppose" />
              </div>
            </div>

            {report.datesNote && (
              <div className="rounded-xl border border-border bg-surface-1/50 p-3.5">
                <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
                  <CalendarClock className="size-4 text-primary" aria-hidden="true" /> مقارنة التواريخ والسياق
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{report.datesNote}</p>
              </div>
            )}
          </div>

          <div className="space-y-5 p-5 sm:p-6 lg:col-span-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold">المصادر ({report.sources.length})</h3>
              {report.sources.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                  لم يُرجِع البحث أي مصادر قابلة للعرض. النتيجة بلا مصادر تستوجب الحذر.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {report.sources.map((source, index) => (
                    <li key={`${source.url}-${index}`} className="rounded-xl border border-border bg-surface-1/50 p-3">
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="flex items-start gap-1.5 text-sm font-medium text-primary hover:underline"
                      >
                        <span className="break-words">{source.title}</span>
                        <ExternalLink className="mt-1 size-3 shrink-0" aria-hidden="true" />
                      </a>
                      <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground/80" dir="ltr">
                        {source.url}
                      </p>
                      <dl className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
                        {source.publisher && (
                          <div className="flex gap-1.5">
                            <dt>الجهة:</dt>
                            <dd>{source.publisher}</dd>
                          </div>
                        )}
                        {source.published_at && (
                          <div className="flex gap-1.5">
                            <dt>النشر:</dt>
                            <dd>{source.published_at}</dd>
                          </div>
                        )}
                        {source.role && (
                          <div className="flex gap-1.5">
                            <dt>الدور:</dt>
                            <dd>{source.role}</dd>
                          </div>
                        )}
                        {source.checked_at && (
                          <div className="flex gap-1.5">
                            <dt>تاريخ التحقق:</dt>
                            <dd>{source.checked_at}</dd>
                          </div>
                        )}
                      </dl>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-border bg-surface-1/40 p-3.5">
              <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
                <Info className="size-4 text-primary" aria-hidden="true" /> حدود التحقق
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">{report.limitations}</p>
            </div>

            <div className="rounded-xl border border-primary/25 bg-primary/[0.06] p-3.5">
              <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
                <Share2 className="size-4 text-primary" aria-hidden="true" /> نصيحة قبل المشاركة
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">{report.sharingAdvice}</p>
            </div>

            <p className="text-[11px] leading-relaxed text-muted-foreground/80">
              التصنيف والأدلة أعلاه مولّدة بالذكاء الاصطناعي اعتمادًا على بحث ويب، وقد تخطئ. افتح المصادر وتحقق منها بنفسك قبل
              اتخاذ قرار أو نشر حكم.
            </p>
          </div>
        </div>
      </section>
      {linkReportSlot}
    </div>
  )
}
