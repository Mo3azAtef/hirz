'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { Activity, BellRing, CheckCircle2, Clock, Flame, Pause, Play, Plus, RotateCcw, Sparkles, Timer, TrendingUp } from 'lucide-react'
import { GuestNotice } from '@/components/ui-kit'
import { createClient } from '@/lib/supabase/client'

export interface WellbeingLog {
  id: string
  kind: 'usage' | 'focus'
  minutes: number
  occurred_on: string
  label: string | null
  created_at: string
}

export interface WellbeingChallenge {
  id: string
  slug: string
  completed_on: string
}

const USAGE_CATEGORIES = [
  { value: 'التواصل الاجتماعي', label: 'التواصل الاجتماعي' },
  { value: 'الدراسة والعمل', label: 'الدراسة والعمل' },
  { value: 'الألعاب', label: 'الألعاب' },
  { value: 'المشاهدة والترفيه', label: 'المشاهدة والترفيه' },
  { value: 'تصفح عام', label: 'تصفح عام' },
]

const CHALLENGES = [
  { slug: 'no-phone-morning', title: 'صباح بلا هاتف (30 دقيقة)', description: 'تأخير فتح الهاتف 30 دقيقة بعد الاستيقاظ.', icon: Clock },
  { slug: 'study-block', title: 'جلسة دراسة عميقة (45 دقيقة)', description: '45 دقيقة تركيز كامل دون إشعارات.', icon: TrendingUp },
  { slug: 'regular-breaks', title: 'استراحة كل ساعة', description: 'خذ 5 دقائق بعيدًا عن الشاشة كل ساعة عمل.', icon: Timer },
  { slug: 'notifications-off', title: 'إسكات الإشعارات', description: 'أوقف إشعارات التطبيقات غير الضرورية ليوم كامل.', icon: BellRing },
  { slug: 'offline-activity', title: 'نشاط بلا شاشة', description: 'خصص ساعة لنشاط رياضي أو قراءة ورقية.', icon: Activity },
  { slug: 'no-screens-before-bed', title: 'لا شاشات قبل النوم', description: 'أوقف الشاشات 45 دقيقة قبل النوم.', icon: Sparkles },
]

function todayIso() {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10)
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function WellbeingDashboard({
  signedIn,
  initialLogs,
  initialChallenges,
}: {
  signedIn: boolean
  initialLogs: WellbeingLog[]
  initialChallenges: WellbeingChallenge[]
}) {
  const [logs, setLogs] = useState<WellbeingLog[]>(initialLogs)
  const [challenges, setChallenges] = useState<WellbeingChallenge[]>(initialChallenges)

  // --- Usage tracker ---
  const [minutes, setMinutes] = useState(60)
  const [category, setCategory] = useState(USAGE_CATEGORIES[0].value)
  const [date, setDate] = useState(todayIso())
  const [logPending, setLogPending] = useState(false)
  const [logMessage, setLogMessage] = useState<string | null>(null)

  async function addLog(kind: 'usage' | 'focus', mins: number, label: string | null, when: string) {
    if (!signedIn) return
    setLogPending(true)
    setLogMessage(null)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setLogMessage('انتهت الجلسة. سجّل الدخول من جديد.')
        return
      }
      const { data, error } = await supabase
        .from('wellbeing_logs')
        .insert({ user_id: user.id, kind, minutes: mins, occurred_on: when, label })
        .select('id, kind, minutes, occurred_on, label, created_at')
        .single()
      if (error || !data) {
        setLogMessage('تعذر حفظ السجل. تحقق من القيمة وحاول مرة أخرى.')
        return
      }
      setLogs((prev) => [data as WellbeingLog, ...prev])
      setLogMessage('تم حفظ السجل')
    } catch {
      setLogMessage('تعذر حفظ السجل. حاول مرة أخرى.')
    } finally {
      setLogPending(false)
    }
  }

  const last7 = useMemo(() => {
    const days: { iso: string; label: string; usage: number; focus: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      days.push({
        iso,
        label: new Intl.DateTimeFormat('ar-SA', { weekday: 'short' }).format(d),
        usage: 0,
        focus: 0,
      })
    }
    for (const log of logs) {
      const day = days.find((entry) => entry.iso === log.occurred_on)
      if (!day) continue
      if (log.kind === 'usage') day.usage += log.minutes
      else day.focus += log.minutes
    }
    return days
  }, [logs])

  const weekUsage = last7.reduce((sum, day) => sum + day.usage, 0)
  const weekFocus = last7.reduce((sum, day) => sum + day.focus, 0)
  const daysLogged = last7.filter((day) => day.usage > 0 || day.focus > 0).length
  const averageUsage = daysLogged ? Math.round(weekUsage / daysLogged) : 0
  const peakDay = last7.reduce((best, day) => (day.usage > best.usage ? day : best), last7[0])

  // Previous week average for trend comparison
  const prevWeekUsage = useMemo(() => {
    const start = new Date()
    start.setDate(start.getDate() - 13)
    const end = new Date()
    end.setDate(end.getDate() - 7)
    const from = start.toISOString().slice(0, 10)
    const to = end.toISOString().slice(0, 10)
    return logs.filter((log) => log.kind === 'usage' && log.occurred_on >= from && log.occurred_on <= to).reduce((sum, log) => sum + log.minutes, 0)
  }, [logs])

  const insights = useMemo(() => {
    const items: string[] = []
    if (daysLogged === 0) return items
    if (averageUsage > 180) items.push(`متوسط استخدامك ${averageUsage} دقيقة يوميًا. جرّب تقليله 20% هذا الأسبوع عبر إسكات الإشعارات وتحديد أوقات محددة للتصفح.`)
    else if (averageUsage > 0 && averageUsage <= 120) items.push('متوسط استخدامك اليومي ضمن نطاق متوازن. حافظ على أوقات خالية من الشاشة.')
    if (weekFocus === 0) items.push('لم تسجّل جلسات تركيز هذا الأسبوع. ابدأ بجلسة 25 دقيقة واحدة يوميًا.')
    else if (weekFocus >= 120) items.push(`سجّلت ${weekFocus} دقيقة تركيز هذا الأسبوع — استمر.`)
    if (prevWeekUsage > 0 && weekUsage < prevWeekUsage) items.push('استخدامك هذا الأسبوع أقل من الأسبوع الماضي. تحسّن جيد.')
    if (prevWeekUsage > 0 && weekUsage > prevWeekUsage * 1.25) items.push('ارتفع استخدامك بنسبة ملحوظة عن الأسبوع الماضي؛ راجع الأسباب.')
    if (daysLogged >= 5) items.push('تسجيلك المنتظم يساعدك على رؤية عاداتك بوضوح.')
    return items
  }, [averageUsage, daysLogged, weekFocus, weekUsage, prevWeekUsage])

  // --- Focus timer ---
  const [focusMinutes, setFocusMinutes] = useState(25)
  const [breakMinutes, setBreakMinutes] = useState(5)
  const [phase, setPhase] = useState<'idle' | 'focus' | 'break'>('idle')
  const [paused, setPaused] = useState(false)
  const [remaining, setRemaining] = useState(25 * 60)
  const phaseRef = useRef<'idle' | 'focus' | 'break'>('idle')

  useEffect(() => {
    if (phase === 'idle' || paused) return
    const timer = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev > 1) return prev - 1
        if (phaseRef.current === 'focus') {
          phaseRef.current = 'break'
          setPhase('break')
          toast.success('انتهت جلسة التركيز. خذ استراحة قصيرة.')
          void addLog('focus', focusMinutes, 'جلسة تركيز مكتملة', todayIso())
          return breakMinutes * 60
        }
        phaseRef.current = 'idle'
        setPhase('idle')
        toast.success('انتهت الاستراحة. يمكنك بدء جلسة جديدة.')
        return focusMinutes * 60
      })
    }, 1000)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, focusMinutes, breakMinutes])

  function startFocus() {
    phaseRef.current = 'focus'
    setPhase('focus')
    setPaused(false)
    setRemaining(focusMinutes * 60)
  }

  function stopTimer() {
    phaseRef.current = 'idle'
    setPhase('idle')
    setPaused(false)
    setRemaining(focusMinutes * 60)
  }

  const totalPhase = phase === 'break' ? breakMinutes * 60 : focusMinutes * 60
  const progress = phase === 'idle' ? 0 : Math.min(100, Math.round(((totalPhase - remaining) / totalPhase) * 100))

  // --- Challenges ---
  const today = todayIso()
  const completedToday = new Set(challenges.filter((entry) => entry.completed_on === today).map((entry) => entry.slug))

  async function completeChallenge(slug: string) {
    if (!signedIn || completedToday.has(slug)) return
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return
      const { data, error } = await supabase
        .from('wellbeing_challenges')
        .insert({ user_id: user.id, slug, completed_on: today })
        .select('id, slug, completed_on')
        .single()
      if (!error && data) setChallenges((prev) => [data as WellbeingChallenge, ...prev])
    } catch {
      // silent; user can retry
    }
  }

  const challengeStreak = useMemo(() => {
    const byDate = new Map<string, number>()
    for (const entry of challenges) byDate.set(entry.completed_on, (byDate.get(entry.completed_on) || 0) + 1)
    let streak = 0
    const cursor = new Date()
    for (let i = 0; i < 14; i++) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
      if (byDate.has(key)) streak += 1
      else break
      cursor.setDate(cursor.getDate() - 1)
    }
    return streak
  }, [challenges])

  return (
    <div className="space-y-7">
      {!signedIn && (
        <GuestNotice
          href="/auth/login?next=/wellbeing"
          message="تتبّع وقت الاستخدام وجلسات التركيز والتحديات يُحفظ في حسابك. يمكنك تجربة المؤقت دون حفظ."
        />
      )}

      {/* Summary */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'استخدام هذا الأسبوع', value: `${weekUsage} دقيقة`, icon: Activity, tone: 'text-primary border-primary/30 bg-primary/10' },
          { label: 'تركيز هذا الأسبوع', value: `${weekFocus} دقيقة`, icon: Timer, tone: 'text-brand-magenta border-brand-magenta/30 bg-brand-magenta/10' },
          { label: 'المتوسط اليومي', value: daysLogged ? `${averageUsage} دقيقة` : '—', icon: TrendingUp, tone: 'text-verdict-medium border-verdict-medium/30 bg-verdict-medium/10' },
          { label: 'أيام متتالية بتحدٍّ', value: `${challengeStreak} يوم`, icon: Flame, tone: 'text-verdict-high border-verdict-high/30 bg-verdict-high/10' },
        ].map((item) => (
          <div key={item.label} className="card-surface flex items-center gap-3 p-4">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${item.tone}`}>
              <item.icon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="mt-0.5 text-lg font-bold leading-tight">{item.value}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Usage tracker */}
        <section className="card-surface p-5 lg:col-span-3" aria-labelledby="usage-title">
          <h2 id="usage-title" className="text-lg font-bold">متتبّع وقت الاستخدام</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            سجّل تقديرك لوقت استخدامك يدويًا. الموقع لا يستطيع قراءة استخدام تطبيقات هاتفك الأخرى دون صلاحيات مخصصة، لذلك يعتمد
            التحليل على إدخالاتك.
          </p>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              void addLog('usage', minutes, category, date)
            }}
            className="mt-4 grid gap-3 sm:grid-cols-2"
          >
            <div>
              <label htmlFor="usage-date" className="mb-1 block text-xs font-medium text-muted-foreground">اليوم</label>
              <input id="usage-date" type="date" max={today} value={date} onChange={(event) => setDate(event.target.value)} className="field" disabled={!signedIn} />
            </div>
            <div>
              <label htmlFor="usage-category" className="mb-1 block text-xs font-medium text-muted-foreground">النشاط</label>
              <select id="usage-category" value={category} onChange={(event) => setCategory(event.target.value)} className="field" disabled={!signedIn}>
                {USAGE_CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="usage-minutes" className="mb-1 block text-xs font-medium text-muted-foreground">المدة (دقيقة)</label>
              <input
                id="usage-minutes"
                type="number"
                min={1}
                max={1440}
                value={minutes}
                onChange={(event) => setMinutes(Math.max(1, Math.min(1440, Number(event.target.value) || 0)))}
                className="field"
                disabled={!signedIn}
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={!signedIn || logPending}
                className="brand-gradient inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-[#04121f] disabled:opacity-50"
              >
                <Plus className="size-4" aria-hidden="true" /> {logPending ? 'جارٍ الحفظ…' : 'إضافة سجل'}
              </button>
            </div>
          </form>
          {logMessage && <p className="mt-2 text-xs text-primary">{logMessage}</p>}

          <div className="mt-5 h-56" role="img" aria-label="رسم بياني لوقت الاستخدام والتركيز خلال آخر سبعة أيام">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last7} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#93a1c2', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#93a1c2', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: '#111931', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: '#eef3ff' }}
                  formatter={(value, name) => [`${value} دقيقة`, name === 'usage' ? 'استخدام' : 'تركيز']}
                />
                <Bar dataKey="usage" fill="#00d5ff" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Bar dataKey="focus" fill="#b34bff" radius={[6, 6, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" aria-hidden="true" /> وقت الاستخدام</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand-magenta" aria-hidden="true" /> جلسات التركيز</span>
            {peakDay?.usage > 0 && <span>أعلى يوم: {peakDay.label} ({peakDay.usage} دقيقة)</span>}
          </div>
        </section>

        {/* Focus timer */}
        <section className="card-surface flex flex-col p-5 lg:col-span-2" aria-labelledby="focus-title">
          <h2 id="focus-title" className="text-lg font-bold">مؤقت التركيز</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">جلسات تركيز واستراحات متناوبة. اترك الصفحة مفتوحة أثناء عمل المؤقت.</p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="focus-min" className="mb-1 block text-xs text-muted-foreground">التركيز (دقيقة)</label>
              <select id="focus-min" value={focusMinutes} disabled={phase !== 'idle'} onChange={(event) => { const v = Number(event.target.value); setFocusMinutes(v); setRemaining(v * 60) }} className="field">
                {[15, 20, 25, 35, 45, 60].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="break-min" className="mb-1 block text-xs text-muted-foreground">الاستراحة (دقيقة)</label>
              <select id="break-min" value={breakMinutes} disabled={phase !== 'idle'} onChange={(event) => setBreakMinutes(Number(event.target.value))} className="field">
                {[3, 5, 10, 15].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          </div>

          <div className="my-5 flex flex-col items-center">
            <p className={`text-xs font-medium ${phase === 'break' ? 'text-verdict-safe' : phase === 'focus' ? 'text-primary' : 'text-muted-foreground'}`}>
              {phase === 'idle' ? 'جاهز للبدء' : phase === 'focus' ? 'وقت التركيز' : 'وقت الاستراحة'}
            </p>
            <p className="mt-1 font-mono text-5xl font-bold tabular-nums" dir="ltr" aria-live="polite">
              {formatTime(remaining)}
            </p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full brand-gradient transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div className="mt-auto flex flex-wrap gap-2">
            {phase === 'idle' ? (
              <button type="button" onClick={startFocus} className="brand-gradient inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#04121f]">
                <Play className="size-4" aria-hidden="true" /> ابدأ التركيز
              </button>
            ) : (
              <>
                <button type="button" onClick={() => setPaused((prev) => !prev)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-surface-2/70 px-4 py-2.5 text-sm font-medium">
                  {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
                  {paused ? 'متابعة' : 'إيقاف مؤقت'}
                </button>
                <button type="button" onClick={stopTimer} className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground">
                  <RotateCcw className="size-4" aria-hidden="true" /> إلغاء
                </button>
              </>
            )}
          </div>
          {!signedIn && <p className="mt-3 text-[11px] text-muted-foreground">سجّل الدخول لحفظ جلسات التركيز المكتملة تلقائيًا.</p>}
        </section>
      </div>

      {/* Challenges + insights */}
      <div className="grid gap-5 lg:grid-cols-5">
        <section className="card-surface p-5 lg:col-span-3" aria-labelledby="challenges-title">
          <h2 id="challenges-title" className="text-lg font-bold">تحديات التوازن الرقمي</h2>
          <p className="mt-1 mb-4 text-xs text-muted-foreground">اختر تحديًا واحدًا أو أكثر لليوم. يمكنك إنجاز كل تحدي مرة واحدة يوميًا.</p>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {CHALLENGES.map((challenge) => {
              const done = completedToday.has(challenge.slug)
              const Icon = challenge.icon
              return (
                <li key={challenge.slug}>
                  <button
                    type="button"
                    onClick={() => void completeChallenge(challenge.slug)}
                    disabled={done || !signedIn}
                    aria-pressed={done}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-start transition-colors ${
                      done
                        ? 'border-verdict-safe/40 bg-verdict-safe/[0.07]'
                        : 'border-border bg-surface-1/50 hover:border-primary/35 disabled:opacity-60'
                    }`}
                  >
                    <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg border ${done ? 'border-verdict-safe/40 bg-verdict-safe/10 text-verdict-safe' : 'border-border bg-surface-2/60 text-primary'}`}>
                      {done ? <CheckCircle2 className="size-4.5" aria-hidden="true" /> : <Icon className="size-4.5" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{challenge.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{challenge.description}</span>
                      {done && <span className="mt-1 block text-[11px] text-verdict-safe">تم الإنجاز اليوم</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="card-surface p-5 lg:col-span-2" aria-labelledby="insights-title">
          <h2 id="insights-title" className="text-lg font-bold">تحليل العادات</h2>
          {insights.length === 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              أضف سجل استخدام أو أكمل جلسة تركيز لتظهر هنا ملاحظات مبنية على بياناتك. هذه الملاحظات توعوية عامة وليست تشخيصًا
              طبيًا أو نفسيًا.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {insights.map((insight) => (
                <li key={insight} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span>{insight}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 rounded-xl border border-border bg-surface-1/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
            إن كان استخدامك للشاشات يسبب لك ضيقًا مستمرًا أو يؤثر على نومك ودراستك، تحدث مع شخص تثق به أو مختص. هذه الأداة لا
            تقدّم تشخيصًا ولا أحكامًا شخصية.
          </p>
        </section>
      </div>
    </div>
  )
}
