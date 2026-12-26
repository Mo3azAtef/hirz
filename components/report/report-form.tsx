'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Flag, Send } from 'lucide-react'
import { ErrorNotice } from '@/components/ui-kit'
import { REPORT_TYPE_LABELS, REPORT_STATUS_LABELS } from '@/lib/types'

const STATUS_FLOW = ['new', 'reviewing', 'verified', 'unconfirmed', 'rejected', 'closed'] as const

export function ThreatReportForm({ signedIn }: { signedIn: boolean }) {
  const [reportType, setReportType] = useState('phishing_link')
  const [target, setTarget] = useState('')
  const [details, setDetails] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)
    setPending(true)
    try {
      const response = await fetch('/api/report-threat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportType, target: target.trim(), details: details.trim(), isAnonymous }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'تعذر إرسال البلاغ. حاول مرة أخرى.')
      setSuccess(payload.message || 'تم استلام بلاغك.')
      setTarget('')
      setDetails('')
      setIsAnonymous(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال البلاغ. حاول مرة أخرى.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <form onSubmit={onSubmit} className="card-surface space-y-4 p-5 sm:p-6 lg:col-span-3">
        <div>
          <label htmlFor="report-type" className="mb-1.5 block text-sm font-semibold">
            نوع البلاغ
          </label>
          <select id="report-type" value={reportType} onChange={(event) => setReportType(event.target.value)} className="field">
            {Object.entries(REPORT_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="report-target" className="mb-1.5 block text-sm font-semibold">
            الرابط أو وصف موجز للتهديد
          </label>
          <input
            id="report-target"
            type="text"
            required
            minLength={3}
            maxLength={1000}
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            placeholder="مثال: http://example-verify.top/login أو اسم حساب منتحل"
            className="field"
          />
        </div>

        <div>
          <label htmlFor="report-details" className="mb-1.5 block text-sm font-semibold">
            تفاصيل إضافية (اختياري)
          </label>
          <textarea
            id="report-details"
            rows={5}
            maxLength={3000}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="أين ظهر التهديد؟ متى؟ وكيف تواصل معك المرسل؟ لا تضف كلمات مرور أو بيانات بطاقة."
            className="field resize-y leading-relaxed"
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            لا تُرفق مستندات هوية أو بيانات مالية. يمكنك ذكر نوع الرسالة ومحتواها دون بياناتك الحقيقية.
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-1/50 p-3.5 text-sm">
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(event) => setIsAnonymous(event.target.checked)}
            className="mt-0.5 size-4 accent-[#00d5ff]"
          />
          <span className="leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">إخفاء اسمي عن العامة</span> — البلاغات ظاهرة لفريق المراجعة فقط ولا
            تُنشر علنًا في كل الأحوال. إن لم تكن مسجلًا فسيُسجَّل البلاغ دون حساب.
          </span>
        </label>

        {error && <ErrorNotice message={error} />}
        {success && (
          <div role="status" className="flex items-start gap-2 rounded-2xl border border-verdict-safe/35 bg-verdict-safe/10 px-4 py-3 text-sm text-verdict-safe">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">{success}</p>
              <p className="mt-1 text-muted-foreground">
                يمكنك متابعة حالات بلاغاتك من{' '}
                <Link href="/reports" className="text-primary hover:underline">
                  التقارير وسجل النشاط
                </Link>
                {!signedIn && ' بعد تسجيل الدخول؛ البلاغات المرسلة كزائر لا تظهر في سجل حساب.'}
              </p>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={pending || target.trim().length < 3}
          className="brand-gradient inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-[#04121f] disabled:opacity-50"
        >
          <Send className="size-4" aria-hidden="true" /> {pending ? 'جارٍ الإرسال…' : 'إرسال البلاغ'}
        </button>
      </form>

      <aside className="card-surface space-y-4 p-5 sm:p-6 lg:col-span-2">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Flag className="size-4 text-primary" aria-hidden="true" /> ماذا يحدث بعد الإرسال؟
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          يراجع فريق حِرْز البلاغ يدويًا قبل أي حكم. لا تُنشر البلاغات تلقائيًا كتهديدات مؤكدة، ولا تُستخدم إلا لتحسين الحماية
          والتوعية.
        </p>
        <div>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">حالات البلاغ</p>
          <ol className="space-y-1.5">
            {STATUS_FLOW.map((status, index) => (
              <li key={status} className="flex items-center gap-2 text-sm">
                <span className="flex size-6 items-center justify-center rounded-lg border border-border bg-surface-1/70 text-[11px] font-mono text-muted-foreground">
                  {index + 1}
                </span>
                <span className={status === 'verified' ? 'text-verdict-safe' : status === 'rejected' ? 'text-verdict-critical' : 'text-muted-foreground'}>
                  {REPORT_STATUS_LABELS[status]}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <p className="rounded-xl border border-border bg-surface-1/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
          للحالات العاجلة جدًا (سرقة أموال، حساب بنكي مخترق) تواصل أولًا مع البنك والجهات الرسمية في بلدك، ثم أرسل البلاغ هنا.
        </p>
      </aside>
    </div>
  )
}
