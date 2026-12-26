'use client'

import { useState } from 'react'
import { BellRing, Megaphone, Plus, Save, Trash2 } from 'lucide-react'
import { ErrorNotice } from '@/components/ui-kit'
import { createClient } from '@/lib/supabase/client'

export interface TipRow {
  id: string
  category: string
  title: string
  body: string
  published: boolean
}

const CATEGORIES = ['accounts', 'phishing', 'privacy', 'data', 'network', 'ai', 'social', 'general']

export function ContentManager({ tips: initialTips, notice: initialNotice }: { tips: TipRow[]; notice: string }) {
  const [tips, setTips] = useState(initialTips)
  const [notice, setNotice] = useState(initialNotice)
  const [tipForm, setTipForm] = useState({ title: '', body: '', category: 'general' })
  const [broadcast, setBroadcast] = useState({ title: '', body: '', href: '/workspace' })
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function addTip(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    if (tipForm.title.trim().length < 3 || tipForm.body.trim().length < 10) {
      setError('أدخل عنوانًا للنصيحة (3 أحرف) ومحتوى أوضح (10 أحرف على الأقل).')
      return
    }
    setBusy(true)
    const supabase = createClient()
    const { data, error: insertError } = await supabase
      .from('safety_tips')
      .insert({ title: tipForm.title.trim().slice(0, 160), body: tipForm.body.trim().slice(0, 1000), category: tipForm.category, published: true })
      .select('id, category, title, body, published')
      .single()
    setBusy(false)
    if (insertError || !data) {
      setError('تعذر إضافة النصيحة.')
      return
    }
    setTips((prev) => [data as TipRow, ...prev])
    setTipForm({ title: '', body: '', category: 'general' })
    setMessage('تمت إضافة النصيحة')
  }

  async function toggleTip(tip: TipRow) {
    const supabase = createClient()
    const { error: updateError } = await supabase.from('safety_tips').update({ published: !tip.published }).eq('id', tip.id)
    if (updateError) {
      setError('تعذر تحديث حالة النصيحة.')
      return
    }
    setTips((prev) => prev.map((item) => (item.id === tip.id ? { ...item, published: !item.published } : item)))
  }

  async function deleteTip(tip: TipRow) {
    const supabase = createClient()
    const { error: deleteError } = await supabase.from('safety_tips').delete().eq('id', tip.id)
    if (deleteError) {
      setError('تعذر حذف النصيحة.')
      return
    }
    setTips((prev) => prev.filter((item) => item.id !== tip.id))
  }

  async function saveNotice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    setBusy(true)
    const supabase = createClient()
    const { error: upsertError } = await supabase
      .from('app_settings')
      .upsert({ key: 'platform_notice', value: { text: notice.trim().slice(0, 500) } }, { onConflict: 'key' })
    setBusy(false)
    if (upsertError) {
      setError('تعذر حفظ إعلان المنصة.')
      return
    }
    setMessage('تم حفظ إعلان المنصة')
  }

  async function sendBroadcast(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    if (broadcast.title.trim().length < 3) {
      setError('أدخل عنوان التنبيه.')
      return
    }
    setBusy(true)
    const supabase = createClient()
    const { data: profiles, error: profilesError } = await supabase.from('profiles').select('id').eq('status', 'active')
    if (profilesError || !profiles || profiles.length === 0) {
      setBusy(false)
      setError('تعذر جلب قائمة المستخدمين النشطين.')
      return
    }
    const href = broadcast.href.trim()
    const rows = (profiles as { id: string }[]).map((profile) => ({
      user_id: profile.id,
      title: broadcast.title.trim().slice(0, 160),
      body: broadcast.body.trim().slice(0, 600) || null,
      kind: 'announcement',
      href: href.startsWith('/') ? href : null,
    }))
    const { error: insertError } = await supabase.from('notifications').insert(rows)
    setBusy(false)
    if (insertError) {
      setError('تعذر إرسال التنبيه للمستخدمين.')
      return
    }
    setBroadcast({ title: '', body: '', href: '/workspace' })
    setMessage(`تم إرسال التنبيه إلى ${rows.length} مستخدمًا نشطًا`)
  }

  return (
    <div className="space-y-5">
      {error && <ErrorNotice message={error} />}
      {message && <p className="text-sm text-verdict-safe">{message}</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card-surface p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Megaphone className="size-4 text-primary" aria-hidden="true" /> إعلان المنصة
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            نص قصير يُحفظ في app_settings تحت المفتاح platform_notice ويظهر للمستخدمين في لوحة الإدارة/الواجهة عند ربطه.
          </p>
          <form onSubmit={saveNotice} className="mt-3 space-y-3">
            <label htmlFor="notice-text" className="sr-only">
              نص الإعلان
            </label>
            <textarea
              id="notice-text"
              rows={3}
              maxLength={500}
              value={notice}
              onChange={(event) => setNotice(event.target.value)}
              className="field resize-y"
              placeholder="مثال: صيانة مجدولة يوم الجمعة من 1-2 صباحًا."
            />
            <button type="submit" disabled={busy} className="brand-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-[#04121f] disabled:opacity-50">
              <Save className="size-4" aria-hidden="true" /> حفظ الإعلان
            </button>
          </form>
        </section>

        <section className="card-surface p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <BellRing className="size-4 text-primary" aria-hidden="true" /> إرسال تنبيه لكل المستخدمين النشطين
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">يُدرج إشعارًا في مركز تنبيهات كل مستخدم نشط. استخدمه للإعلانات المهمة فقط.</p>
          <form onSubmit={sendBroadcast} className="mt-3 space-y-2.5">
            <label className="sr-only" htmlFor="broadcast-title">عنوان التنبيه</label>
            <input id="broadcast-title" value={broadcast.title} onChange={(event) => setBroadcast({ ...broadcast, title: event.target.value })} className="field" placeholder="عنوان التنبيه" />
            <label className="sr-only" htmlFor="broadcast-body">نص التنبيه</label>
            <textarea id="broadcast-body" rows={2} value={broadcast.body} onChange={(event) => setBroadcast({ ...broadcast, body: event.target.value })} className="field resize-y" placeholder="نص التنبيه (اختياري)" />
            <label className="sr-only" htmlFor="broadcast-href">الرابط الداخلي</label>
            <input id="broadcast-href" dir="ltr" value={broadcast.href} onChange={(event) => setBroadcast({ ...broadcast, href: event.target.value })} className="field text-start font-mono text-xs" placeholder="/workspace" />
            <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-primary/35 bg-primary/10 px-4 py-2 text-sm font-medium text-primary disabled:opacity-50">
              <BellRing className="size-4" aria-hidden="true" /> إرسال التنبيه
            </button>
          </form>
        </section>
      </div>

      <section className="card-surface p-5">
        <h2 className="text-base font-bold">النصائح الأمنية ({tips.length})</h2>
        <form onSubmit={addTip} className="mt-3 grid gap-2.5 sm:grid-cols-[140px_1fr_auto]">
          <div>
            <label htmlFor="tip-category" className="mb-1 block text-xs text-muted-foreground">التصنيف</label>
            <select id="tip-category" value={tipForm.category} onChange={(event) => setTipForm({ ...tipForm, category: event.target.value })} className="field h-10">
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tip-title" className="mb-1 block text-xs text-muted-foreground">العنوان</label>
            <input id="tip-title" value={tipForm.title} onChange={(event) => setTipForm({ ...tipForm, title: event.target.value })} className="field h-10" />
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={busy} className="brand-gradient inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-[#04121f] disabled:opacity-50">
              <Plus className="size-4" aria-hidden="true" /> إضافة نصيحة
            </button>
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="tip-body" className="mb-1 block text-xs text-muted-foreground">النص</label>
            <textarea id="tip-body" rows={2} value={tipForm.body} onChange={(event) => setTipForm({ ...tipForm, body: event.target.value })} className="field resize-y" />
          </div>
        </form>

        <ul className="mt-4 divide-y divide-border">
          {tips.map((tip) => (
            <li key={tip.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {tip.title}
                  <span className="ms-2 rounded-md border border-border bg-surface-1/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">{tip.category}</span>
                  {!tip.published && <span className="ms-2 text-[10px] text-verdict-medium">مسودة</span>}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{tip.body}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => void toggleTip(tip)} className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">
                  {tip.published ? 'إخفاء' : 'نشر'}
                </button>
                <button type="button" onClick={() => void deleteTip(tip)} className="inline-flex items-center gap-1 rounded-lg border border-verdict-critical/30 px-2.5 py-1 text-xs text-verdict-critical hover:bg-verdict-critical/10">
                  <Trash2 className="size-3.5" aria-hidden="true" /> حذف
                </button>
              </div>
            </li>
          ))}
          {tips.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">لا توجد نصائح بعد.</li>}
        </ul>
      </section>
    </div>
  )
}
