'use client'

import { useMemo, useState } from 'react'
import {
  BadgeAlert,
  CheckCircle2,
  ChevronLeft,
  EyeOff,
  FileKey,
  FileWarning,
  KeyRound,
  Link2,
  LockKeyhole,
  MailWarning,
  RotateCcw,
  Save,
  ShieldCheck,
  UserX,
  XCircle,
} from 'lucide-react'
import { PrintButton } from '@/components/ui-kit'
import { createClient } from '@/lib/supabase/client'
import type { IncidentType } from '@/lib/incidents'

const ICONS: Record<string, typeof LockKeyhole> = {
  'lock-keyhole': LockKeyhole,
  link: Link2,
  'mail-warning': MailWarning,
  'file-warning': FileWarning,
  'badge-alert': BadgeAlert,
  'file-key': FileKey,
  'user-x': UserX,
  'key-round': KeyRound,
  'eye-off': EyeOff,
}

const SECTIONS: Array<{ key: keyof Pick<IncidentType, 'immediate' | 'avoid' | 'protect' | 'evidence' | 'report'>; title: string; tone: string; icon: typeof ShieldCheck }> = [
  { key: 'immediate', title: 'ما الذي تفعله أولًا؟', tone: 'text-verdict-critical', icon: ShieldCheck },
  { key: 'avoid', title: 'ما الذي يجب تجنّبه؟', tone: 'text-verdict-critical', icon: XCircle },
  { key: 'protect', title: 'كيف تحمي حساباتك وأجهزتك؟', tone: 'text-primary', icon: ShieldCheck },
  { key: 'evidence', title: 'كيف تحفظ الأدلة الرقمية بأمان؟', tone: 'text-verdict-medium', icon: FileWarning },
  { key: 'report', title: 'كيف تُبلغ الجهة المختصة؟', tone: 'text-verdict-safe', icon: MailWarning },
]

export function IncidentGuide({ incidents, signedIn }: { incidents: IncidentType[]; signedIn: boolean }) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const [steps, setSteps] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [saveMsg, setSaveMsg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const selected = useMemo(() => incidents.find((item) => item.slug === selectedSlug) ?? null, [incidents, selectedSlug])

  function toggleStep(key: string) {
    setSteps((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]))
  }

  async function saveIncident() {
    if (!selected || !signedIn) return
    setSaving(true)
    setSaveMsg(null)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setSaveMsg('انتهت الجلسة. سجّل الدخول من جديد.')
        return
      }
      const { error } = await supabase.from('incident_reports').insert({
        user_id: user.id,
        incident_type: selected.slug,
        notes: notes.trim() ? notes.trim().slice(0, 2000) : null,
        steps_completed: steps,
      })
      setSaveMsg(error ? 'تعذر حفظ الحالة. حاول مرة أخرى.' : 'تم حفظ الحالة في سجلك. يمكنك متابعتها من التقارير.')
    } catch {
      setSaveMsg('تعذر حفظ الحالة. حاول مرة أخرى.')
    } finally {
      setSaving(false)
    }
  }

  if (!selected) {
    return (
      <div>
        <h2 className="mb-1 text-lg font-bold">اختر نوع الحادث</h2>
        <p className="mb-5 text-sm text-muted-foreground">اختر ما ينطبق عليك لتحصل على خطوات مرتبة تناسب المستخدم غير المتخصص.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {incidents.map((incident) => {
            const Icon = ICONS[incident.icon] ?? ShieldCheck
            return (
              <button
                key={incident.slug}
                type="button"
                onClick={() => {
                  setSelectedSlug(incident.slug)
                  setSteps([])
                  setNotes('')
                  setSaveMsg(null)
                }}
                className="card-surface flex items-start gap-3 p-4 text-start transition-all hover:border-primary/35 hover:bg-surface-2/70"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{incident.title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{incident.summary}</span>
                </span>
                <ChevronLeft className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  const Icon = ICONS[selected.icon] ?? ShieldCheck

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setSelectedSlug(null)
            setSaveMsg(null)
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" /> تغيير نوع الحادث
        </button>
        <PrintButton label="طباعة الخطوات" />
      </div>

      <section className="card-surface print-surface p-5 sm:p-6" aria-live="polite">
        <div className="flex items-start gap-3 border-b border-border pb-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">خطة استجابة</p>
            <h2 className="text-xl font-bold">{selected.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{selected.summary}</p>
          </div>
        </div>

        <div className="mt-5 space-y-5">
          {SECTIONS.map((section) => {
            const SectionIcon = section.icon
            return (
              <div key={section.key}>
                <h3 className={`mb-2 flex items-center gap-2 text-sm font-semibold ${section.tone}`}>
                  <SectionIcon className="size-4" aria-hidden="true" /> {section.title}
                </h3>
                <ul className="space-y-2">
                  {selected[section.key].map((item, index) => {
                    const key = `${section.key}-${index}`
                    const checked = steps.includes(key)
                    return (
                      <li key={key}>
                        <label className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed transition-colors ${checked ? 'border-verdict-safe/35 bg-verdict-safe/[0.06]' : 'border-border bg-surface-1/40'}`}>
                          <input type="checkbox" checked={checked} onChange={() => toggleStep(key)} className="mt-0.5 size-4 shrink-0 accent-[#00d5ff]" />
                          <span className={checked ? 'text-foreground' : 'text-muted-foreground'}>{item}</span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>

        <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/[0.05] p-4 text-xs leading-relaxed text-muted-foreground">
          الخطوات إرشادية للتوعية والحماية الذاتية ولا تُغني عن الجهات المختصة أو مختص أمني عند الحاجة. لا تدفع فدية ولا تشارك
          رموز التحقق. إذا كان الحادث جريمة، فاتصل بالجهات المختصة في بلدك.
        </div>

        <div className="no-print mt-6 border-t border-border pt-5">
          <label htmlFor="incident-notes" className="mb-1.5 block text-sm font-semibold">
            ملاحظاتك عن الحادث (اختياري)
          </label>
          <textarea
            id="incident-notes"
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="مثال: لاحظت رسالة تسجيل دخول من مدينة أخرى صباح اليوم…"
            className="field resize-y"
            disabled={!signedIn}
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void saveIncident()}
              disabled={!signedIn || saving}
              className="brand-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#04121f] disabled:opacity-50"
            >
              {saving ? <RotateCcw className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              {saving ? 'جارٍ الحفظ…' : 'حفظ الحالة في سجلي'}
            </button>
            <p className="text-xs text-muted-foreground">
              {signedIn ? `${steps.length} خطوة محددة.` : 'سجّل الدخول لحفظ خطة الاستجابة وملاحظاتك في سجلك.'}
            </p>
          </div>
          {saveMsg && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-primary">
              <CheckCircle2 className="size-3.5" aria-hidden="true" /> {saveMsg}
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
