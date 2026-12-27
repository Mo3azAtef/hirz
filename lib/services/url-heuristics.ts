import type { Severity } from '@/lib/types'

export interface UrlSignal {
  code: string
  severity: Severity
  message: string
}

// Length and label-count quirks that legitimate sites (CDNs, portals, tracking links) also have.
// They stay out of the verdict and reasons once a reputation source has verified the target as clean.
const SOFT_SIGNAL_CODES = new Set(['many_subdomains', 'long_url', 'long_domain'])

export function isSoftSignal(code: string) {
  return SOFT_SIGNAL_CODES.has(code)
}

const SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'adf.ly',
  'bit.do',
  'cutt.ly',
  'rebrand.ly',
  'shorturl.at',
  'rb.gy',
  'su.pr',
  'lnkd.in',
  's.id',
  'clck.ru',
])

const SUSPICIOUS_TLDS = new Set([
  'zip',
  'mov',
  'top',
  'xyz',
  'click',
  'link',
  'work',
  'gq',
  'tk',
  'ml',
  'cf',
  'ga',
  'buzz',
  'rest',
  'monster',
  'cam',
  'surf',
  'bar',
  'quest',
  'lol',
  'icu',
  'vip',
  'fit',
  'cyou',
  'sbs',
])

const SENSITIVE_KEYWORDS = [
  'login',
  'verify',
  'account',
  'update',
  'secure',
  'wallet',
  'bank',
  'password',
  'signin',
  'confirm',
  'billing',
  'absher',
  'otp',
  'recovery',
  'unlock',
  'gov',
  'paypal',
  'apple',
  'microsoft',
  'whatsapp',
  'stc',
  'alrajhi',
  'riyad',
]

export interface ParsedUrl {
  url: URL
  normalized: string
  hostname: string
  domain: string
  isIpHost: boolean
  isPunycode: boolean
}

export function parseHttpUrl(input: string): { ok: true; value: ParsedUrl } | { ok: false; error: string } {
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, error: 'أدخل رابطًا أولًا.' }
  if (trimmed.length > 2048) return { ok: false, error: 'الرابط طويل جدًا (الحد 2048 حرفًا).' }

  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`

  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return { ok: false, error: 'صيغة الرابط غير صحيحة. مثال صحيح: https://example.com/page' }
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: 'تُدعم روابط http و https فقط.' }
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, '')
  if (!hostname || (!hostname.includes('.') && hostname !== 'localhost')) {
    return { ok: false, error: 'الرابط لا يحتوي على نطاق صالح.' }
  }
  if (/\s/.test(hostname)) {
    return { ok: false, error: 'نطاق الرابط يحتوي على مسافات غير صالحة.' }
  }

  const isIpHost = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(':') || hostname.startsWith('[')
  const labels = hostname.split('.')
  const isPunycode = labels.some((label) => label.startsWith('xn--'))

  // Strip "www." only for the displayable registrable domain estimate.
  const core = labels.length > 2 && labels[0] === 'www' ? labels.slice(1) : labels
  const domain = core.slice(-2).join('.')

  return {
    ok: true,
    value: {
      url,
      normalized: url.toString(),
      hostname,
      domain,
      isIpHost,
      isPunycode,
    },
  }
}

export function analyzeUrlHeuristics(parsed: ParsedUrl): UrlSignal[] {
  const signals: UrlSignal[] = []
  const { url, hostname, isIpHost, isPunycode } = parsed
  const lowerFull = url.toString().toLowerCase()

  if (url.protocol === 'http:') {
    signals.push({
      code: 'no_https',
      severity: 'medium',
      message: 'الرابط يستخدم HTTP غير المشفّر؛ البيانات المرسلة عبره يمكن اعتراضها.',
    })
  }

  if (isIpHost) {
    signals.push({
      code: 'ip_host',
      severity: 'high',
      message: 'الرابط يشير مباشرة إلى عنوان IP بدل نطاق معروف، وهو نمط شائع في الصفحات المؤقتة للاحتيال.',
    })
  }

  if (isPunycode) {
    signals.push({
      code: 'punycode',
      severity: 'high',
      message: 'النطاق يحتوي على ترميز Punycode (xn--) وقد يكون محاولة انتحال لنطاق شهير بأحرف متشابهة.',
    })
  }

  if (url.username || url.password) {
    signals.push({
      code: 'userinfo',
      severity: 'high',
      message: 'الرابط يحتوي على جزء @ قبل النطاق، وهي حيلة لإخفاء النطاق الحقيقي.',
    })
  }

  if (SHORTENERS.has(hostname)) {
    signals.push({
      code: 'shortener',
      severity: 'medium',
      message: 'الرابط يستخدم خدمة اختصار روابط، فلا يظهر النطاق الحقيقي للمقصد قبل الفتح.',
    })
  }

  const tld = hostname.split('.').pop() || ''
  if (SUSPICIOUS_TLDS.has(tld)) {
    signals.push({
      code: 'suspicious_tld',
      severity: 'medium',
      message: `امتداد النطاق (.${tld}) يُستغل كثيرًا في حملات التصيد بسبب انخفاض تكلفته.`,
    })
  }

  if (hostname.split('.').length > 4) {
    signals.push({
      code: 'many_subdomains',
      severity: 'medium',
      message: 'الرابط يحتوي على نطاقات فرعية كثيرة، وقد يُستخدم لإيهام الزائر بأنه على موقع رسمي.',
    })
  }

  if (url.port && !['80', '443'].includes(url.port)) {
    signals.push({
      code: 'nonstandard_port',
      severity: 'medium',
      message: `الرابط يستخدم منفذًا غير معتاد (${url.port}).`,
    })
  }

  if (parsed.normalized.length > 120) {
    signals.push({
      code: 'long_url',
      severity: 'low',
      message: 'الرابط طويل بشكل غير معتاد، وقد يُستخدم لإخفاء المسار الحقيقي.',
    })
  }

  if (url.password || /pass(word)?=|otp|token=|session=/i.test(url.search)) {
    signals.push({
      code: 'sensitive_query',
      severity: 'high',
      message: 'معاملات الرابط تحتوي على كلمات حساسة مثل كلمة المرور أو رمز التحقق.',
    })
  }

  const keywordHits = SENSITIVE_KEYWORDS.filter((keyword) => hostname.includes(keyword) || lowerFull.includes(`/${keyword}`))
  if (keywordHits.length >= 2) {
    signals.push({
      code: 'keyword_stuffing',
      severity: 'medium',
      message: `الرابط يحتوي على كلمات طمأنة أو حسّاسة متكررة (${keywordHits.slice(0, 4).join(', ')})، وهو أسلوب شائع في صفحات التصيد.`,
    })
  }

  const brandLike = ['paypal', 'apple', 'microsoft', 'google', 'absher', 'alrajhi', 'stc'].find((brand) =>
    hostname.includes(brand),
  )
  if (brandLike && !hostname.endsWith(`${brandLike}.com`) && !hostname.endsWith(`${brandLike}.sa`) && !hostname.endsWith(`${brandLike}.net`) && !hostname.endsWith(`${brandLike}.org`)) {
    signals.push({
      code: 'brand_in_subdomain',
      severity: 'high',
      message: `الرابط يحتوي على اسم جهة معروفة (${brandLike}) داخل نطاق لا يبدو أنه النطاق الرسمي لها.`,
    })
  }

  if (hostname.includes('@') || hostname.includes('%40')) {
    signals.push({
      code: 'encoded_at',
      severity: 'high',
      message: 'الرابط يحتوي على رموز مشفّرة قد تخفي الوجهة الحقيقية.',
    })
  }

  return signals
}

export function analyzeDomainHeuristics(domain: string): UrlSignal[] {
  const signals: UrlSignal[] = []
  const clean = domain.trim().toLowerCase()
  if (clean.startsWith('xn--') || clean.includes('.xn--')) {
    signals.push({
      code: 'punycode',
      severity: 'high',
      message: 'النطاق يستخدم Punycode وقد يكون انتحالًا لنطاق شهير.',
    })
  }
  if (SUSPICIOUS_TLDS.has(clean.split('.').pop() || '')) {
    signals.push({
      code: 'suspicious_tld',
      severity: 'medium',
      message: 'امتداد النطاق شائع الاستخدام في حملات التصيد.',
    })
  }
  if (/\d{4,}/.test(clean)) {
    signals.push({
      code: 'numeric_domain',
      severity: 'low',
      message: 'النطاق يحتوي على سلسلة أرقام طويلة، ما قد يشير إلى نطاق مُولّد آليًا.',
    })
  }
  if (clean.split('.').length > 3) {
    signals.push({
      code: 'many_subdomains',
      severity: 'medium',
      message: 'عدد النطاقات الفرعية كبير بشكل غير معتاد.',
    })
  }
  if (clean.length > 40) {
    signals.push({
      code: 'long_domain',
      severity: 'low',
      message: 'طول النطاق غير معتاد.',
    })
  }
  return signals
}

export function aggregateSeverity(signals: UrlSignal[], extra: Severity[] = []): Severity {
  const order: Severity[] = ['critical', 'high', 'medium', 'low', 'none', 'unknown']
  const all = [...signals.map((signal) => signal.severity), ...extra]
  for (const level of order) {
    if (all.includes(level)) return level
  }
  return 'unknown'
}
