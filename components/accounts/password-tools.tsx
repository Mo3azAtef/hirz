'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import zxcvbn from 'zxcvbn'
import { Check, Copy, Eye, EyeOff, KeyRound, RefreshCw, ShieldAlert, ShieldCheck, ShieldX, Sparkles } from 'lucide-react'
import { ErrorNotice } from '@/components/ui-kit'

const SCORE_META = [
  { label: 'ضعيفة جدًا', tone: 'text-verdict-critical', bar: 'bg-verdict-critical', width: 'w-[12%]' },
  { label: 'ضعيفة', tone: 'text-verdict-high', bar: 'bg-verdict-high', width: 'w-[30%]' },
  { label: 'متوسطة', tone: 'text-verdict-medium', bar: 'bg-verdict-medium', width: 'w-[55%]' },
  { label: 'جيدة', tone: 'text-verdict-low', bar: 'bg-verdict-low', width: 'w-[78%]' },
  { label: 'قوية', tone: 'text-verdict-safe', bar: 'bg-verdict-safe', width: 'w-full' },
] as const

function localArabicHints(password: string): string[] {
  const hints: string[] = []
  if (password.length === 0) return hints
  if (password.length < 12) hints.push('اجعل طول كلمة المرور 12 حرفًا على الأقل، أو استخدم عبارة مرور من 4 كلمات غير مترابطة.')
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    hints.push('استخدم مزيجًا من الأحرف الكبيرة والصغيرة والأرقام والرموز، أو عبارة مرور طويلة.')
  }
  if (/(.)\1{2,}/.test(password)) hints.push('تجنّب تكرار نفس الحرف أكثر من مرتين متتاليتين.')
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf|zxcv)/i.test(password)) {
    hints.push('تجنّب التسلسلات الشائعة مثل 1234 أو abcd أو qwerty.')
  }
  if (/(password|passw0rd|admin|welcome|iloveyou|letmein|qwerty|123456)/i.test(password)) {
    hints.push('لا تستخدم كلمات مرور شائعة أو بيانات شخصية يمكن تخمينها.')
  }
  if (/[\u0600-\u06FF]/.test(password)) {
    hints.push('ملاحظة: قوائم zxcvbn اللغوية تركز على الإنجليزية، لذا قد لا تقدّر أنماط الكلمات العربية بدقة مساوية؛ اعتمد أيضًا على الطول والتفرّد.')
  }
  return hints
}

function PasswordStrength() {
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)

  const result = useMemo(() => {
    if (!password) return null
    return zxcvbn(password)
  }, [password])

  const hints = useMemo(() => localArabicHints(password), [password])
  const meta = result ? SCORE_META[result.score] : null

  return (
    <div className="card-surface p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-9 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
          <KeyRound className="size-4.5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold">قياس قوة كلمة المرور</h2>
          <p className="text-xs text-muted-foreground">يُقيَّم محليًا داخل متصفحك فقط ولا يُرسل إلى أي خادم.</p>
        </div>
      </div>

      <label htmlFor="strength-password" className="sr-only">
        كلمة المرور للاختبار
      </label>
      <div className="relative">
        <input
          id="strength-password"
          type={visible ? 'text' : 'password'}
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="اكتب كلمة مرور للاختبار (ليست كلمة مرورك الحقيقية بالضرورة)"
          className="field pe-11 text-start font-mono"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
          className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>

      {result && meta && (
        <div className="mt-4 space-y-3" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <span className={`text-sm font-bold ${meta.tone}`}>{meta.label}</span>
            <span className="text-xs text-muted-foreground">
              درجة {result.score}/4 · زمن تخمين تقديري: {result.crack_times_display.offline_slow_hashing_1e4_per_second}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className={`h-full rounded-full transition-all ${meta.bar} ${meta.width}`} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface-1/50 p-3">
              <p className="mb-1.5 text-xs font-semibold text-foreground">تقييم مكتبة zxcvbn</p>
              {result.feedback.warning ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  تحذير: {result.feedback.warning}
                  <span className="mt-1 block text-[11px] text-muted-foreground/70">(رسائل المكتبة بالإنجليزية)</span>
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">لا يوجد تحذير مباشر من المكتبة.</p>
              )}
              {result.feedback.suggestions.length > 0 && (
                <ul className="mt-1.5 list-disc space-y-1 ps-4 text-xs text-muted-foreground">
                  {result.feedback.suggestions.map((suggestion) => (
                    <li key={suggestion}>{suggestion}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-border bg-surface-1/50 p-3">
              <p className="mb-1.5 text-xs font-semibold text-foreground">تنبيهات إضافية</p>
              {hints.length === 0 ? (
                <p className="text-xs leading-relaxed text-verdict-safe">لا توجد ملاحظات إضافية على النمط الظاهر.</p>
              ) : (
                <ul className="list-disc space-y-1 ps-4 text-xs leading-relaxed text-muted-foreground">
                  {hints.map((hint) => (
                    <li key={hint}>{hint}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function BreachCheck() {
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ found: boolean; count: number } | null>(null)

  async function check() {
    if (!password) return
    setPending(true)
    setError(null)
    setResult(null)
    try {
      const bytes = new TextEncoder().encode(password)
      const digest = await crypto.subtle.digest('SHA-1', bytes)
      const hex = Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()
      const prefix = hex.slice(0, 5)
      const suffix = hex.slice(5)

      const response = await fetch(`/api/passwords/range?prefix=${prefix}`, { cache: 'no-store' })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.error || 'تعذر الاتصال بخدمة فحص التسريبات.')
      }
      const text = await response.text()
      let count = 0
      for (const line of text.split('\n')) {
        const [lineSuffix, lineCount] = line.trim().split(':')
        if (lineSuffix?.toUpperCase() === suffix) {
          count = Number.parseInt(lineCount || '0', 10) || 0
          break
        }
      }
      setResult({ found: count > 0, count })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إكمال الفحص. حاول مرة أخرى.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="card-surface p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-9 items-center justify-center rounded-xl border border-verdict-high/25 bg-verdict-high/10 text-verdict-high">
          <ShieldAlert className="size-4.5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold">فحص تسريب كلمة المرور</h2>
          <p className="text-xs text-muted-foreground">
            عبر Have I Been Pwned بطريقة k-anonymity: يُرسل أول 5 أحرف من SHA-1 فقط، والمقارنة تتم في متصفحك.
          </p>
        </div>
      </div>

      <label htmlFor="breach-password" className="sr-only">
        كلمة المرور لفحص التسريب
      </label>
      <div className="relative">
        <input
          id="breach-password"
          type={visible ? 'text' : 'password'}
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            setResult(null)
          }}
          placeholder="اكتب كلمة المرور للتحقق من ظهورها في التسريبات"
          className="field pe-11 text-start font-mono"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
          className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void check()}
          disabled={pending || password.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2/70 px-4 py-2 text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
        >
          {pending ? 'جارٍ الفحص…' : 'افحص التسريب'}
        </button>
        <p className="text-xs text-muted-foreground">
          لا تُحفظ كلمة المرور ولا بصمتها الكاملة، ولا تُرسل إلا البادئة المكوّنة من 5 أحرف.
        </p>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorNotice message={error} />
        </div>
      )}

      {result && (
        <div
          aria-live="polite"
          className={`mt-4 rounded-xl border p-4 text-sm leading-relaxed ${
            result.found
              ? 'border-verdict-critical/35 bg-verdict-critical/10 text-verdict-critical'
              : 'border-verdict-safe/35 bg-verdict-safe/10 text-verdict-safe'
          }`}
        >
          {result.found ? (
            <>
              <p className="flex items-center gap-2 font-semibold">
                <ShieldX className="size-4" aria-hidden="true" /> ظهرت كلمة المرور في قواعد التسريبات {result.count.toLocaleString('ar-SA')} مرة.
              </p>
              <p className="mt-1 text-muted-foreground">
                لا تستخدمها في أي حساب. غيّرها فورًا في كل حساب تستعملها فيه، واستخدم كلمة مرور فريدة لكل خدمة.
              </p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="size-4" aria-hidden="true" /> لم تظهر كلمة المرور في قاعدة Pwned Passwords.
              </p>
              <p className="mt-1 text-muted-foreground">
                عدم الظهور لا يعني أنها آمنة تمامًا؛ قد تكون مرتبطة ببيانات شخصية يمكن تخمينها. استخدم كلمة مرور طويلة وفريدة.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

const SETS = {
  lowercase: 'abcdefghijkmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  numbers: '23456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/',
}
const SIMILAR = /[il1Lo0O]/g

function randomIndex(max: number) {
  const buffer = new Uint32Array(1)
  const limit = Math.floor(0xffffffff / max) * max
  let value = 0
  do {
    crypto.getRandomValues(buffer)
    value = buffer[0]
  } while (value >= limit)
  return value % max
}

function PasswordGenerator() {
  const [length, setLength] = useState(20)
  const [useLower, setUseLower] = useState(true)
  const [useUpper, setUseUpper] = useState(true)
  const [useNumbers, setUseNumbers] = useState(true)
  const [useSymbols, setUseSymbols] = useState(true)
  const [excludeSimilar, setExcludeSimilar] = useState(true)
  const [value, setValue] = useState('')
  const [copied, setCopied] = useState(false)

  const generate = useCallback(() => {
    let pools: string[] = []
    if (useLower) pools.push(SETS.lowercase)
    if (useUpper) pools.push(SETS.uppercase)
    if (useNumbers) pools.push(SETS.numbers)
    if (useSymbols) pools.push(SETS.symbols)
    pools = pools.map((pool) => (excludeSimilar ? pool.replace(SIMILAR, '') : pool)).filter(Boolean)
    if (pools.length === 0) {
      setValue('')
      return
    }
    const all = pools.join('')
    const chars: string[] = []
    for (const pool of pools) {
      if (chars.length < length) chars.push(pool[randomIndex(pool.length)])
    }
    while (chars.length < length) chars.push(all[randomIndex(all.length)])
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1)
      ;[chars[i], chars[j]] = [chars[j], chars[i]]
    }
    setValue(chars.join('').slice(0, length))
    setCopied(false)
  }, [length, useLower, useUpper, useNumbers, useSymbols, excludeSimilar])

  useEffect(() => {
    generate()
  }, [generate])

  const strength = useMemo(() => (value ? zxcvbn(value) : null), [value])

  async function copy() {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const toggle = (checked: boolean, setter: (value: boolean) => void, label: string) => (
    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-1/50 px-3 py-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(event) => setter(event.target.checked)} className="size-4 accent-[#00d5ff]" />
      {label}
    </label>
  )

  return (
    <div className="card-surface p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-9 items-center justify-center rounded-xl border border-brand-violet/30 bg-brand-violet/10 text-brand-magenta">
          <Sparkles className="size-4.5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold">مولّد كلمات المرور</h2>
          <p className="text-xs text-muted-foreground">عشوائية قوية عبر Web Crypto داخل متصفحك، دون إرسال أو حفظ تلقائي.</p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <output
          htmlFor="gen-length"
          dir="ltr"
          aria-live="polite"
          className="flex min-h-11 flex-1 items-center rounded-xl border border-primary/25 bg-background/70 px-3.5 font-mono text-sm break-all text-foreground"
        >
          {value || 'اختر خيارًا واحدًا على الأقل'}
        </output>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={copy}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-surface-2/70 px-4 text-sm font-medium transition-colors hover:border-primary/40"
          >
            {copied ? <Check className="size-4 text-verdict-safe" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? 'تم النسخ' : 'نسخ'}
          </button>
          <button
            type="button"
            onClick={generate}
            className="brand-gradient inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-[#04121f] transition-opacity hover:opacity-90"
          >
            <RefreshCw className="size-4" aria-hidden="true" /> إنشاء جديد
          </button>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <label htmlFor="gen-length" className="font-medium text-foreground">
            الطول: {length} حرفًا
          </label>
          {strength && <span className="text-muted-foreground">قوة zxcvbn: {SCORE_META[strength.score].label}</span>}
        </div>
        <input
          id="gen-length"
          type="range"
          min={8}
          max={64}
          value={length}
          onChange={(event) => setLength(Number(event.target.value))}
          className="w-full accent-[#00d5ff]"
        />
        {strength && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className={`h-full rounded-full transition-all ${SCORE_META[strength.score].bar} ${SCORE_META[strength.score].width}`} />
          </div>
        )}
      </div>

      <fieldset className="mt-4">
        <legend className="mb-2 text-xs font-semibold text-muted-foreground">المكوّنات</legend>
        <div className="flex flex-wrap gap-2">
          {toggle(useLower, setUseLower, 'أحرف صغيرة')}
          {toggle(useUpper, setUseUpper, 'أحرف كبيرة')}
          {toggle(useNumbers, setUseNumbers, 'أرقام')}
          {toggle(useSymbols, setUseSymbols, 'رموز')}
          {toggle(excludeSimilar, setExcludeSimilar, 'استبعاد المحارف المتشابهة (l,1,O,0)')}
        </div>
      </fieldset>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        لا تحفظ كلمة المرور المولدة في ملاحظة أو محادثة. الأفضل حفظها في مدير كلمات مرور موثوق، وتفعيل المصادقة الثنائية للحسابات المهمة.
      </p>
    </div>
  )
}

export function PasswordTools() {
  const [tab, setTab] = useState<'strength' | 'breach' | 'generator'>('strength')
  const tabs = [
    { key: 'strength', label: 'قياس القوة' },
    { key: 'breach', label: 'فحص التسريب' },
    { key: 'generator', label: 'المولّد الآمن' },
  ] as const

  return (
    <div className="space-y-4">
      <div className="inline-flex flex-wrap rounded-xl border border-border bg-surface-1/60 p-1" role="tablist" aria-label="أدوات كلمات المرور">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              tab === item.key ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'strength' && <PasswordStrength />}
      {tab === 'breach' && <BreachCheck />}
      {tab === 'generator' && <PasswordGenerator />}
    </div>
  )
}
