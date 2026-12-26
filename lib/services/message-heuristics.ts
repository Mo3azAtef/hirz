import type { Severity } from '@/lib/types'

export interface MessageIndicator {
  code: string
  label: string
  severity: Severity
  evidence: string
}

export interface MessageAnalysis {
  verdict: 'likely_phishing' | 'suspicious' | 'unclear' | 'low_signals'
  verdictLabel: string
  severity: Severity
  score: number
  indicators: MessageIndicator[]
  links: string[]
  recommendations: string[]
}

const RULES: Array<{
  code: string
  label: string
  severity: Severity
  weight: number
  patterns: RegExp[]
}> = [
  {
    code: 'credential_request',
    label: 'طلب بيانات دخول أو رمز تحقق',
    severity: 'critical',
    weight: 30,
    patterns: [
      /(كلمة\s*(ال)?مرور|الرقم\s*السري|رمز\s*(ال)?تحقق|رمز\s*(ال)?دخول|otp|كود\s*التحقق)/i,
      /(password|passcode|pin\s*code|one[-\s]?time\s*code|verification\s*code)/i,
    ],
  },
  {
    code: 'urgency',
    label: 'استعجال أو تهديد بمهلة زمنية',
    severity: 'high',
    weight: 18,
    patterns: [
      /(خلال\s*(٢٤|24)\s*ساعة|فورًا|فورا|عاجل|سيتم\s*(إغلاق|إيقاف|تعليق)|سيُغلق|آخر\s*تحذير|مطلوب\s*مباشرة)/i,
      /(urgent|immediately|within\s*24\s*hours|account\s*will\s*be\s*(closed|suspended)|final\s*warning)/i,
    ],
  },
  {
    code: 'account_threat',
    label: 'تهديد بإغلاق الحساب أو تعليقه',
    severity: 'high',
    weight: 16,
    patterns: [
      /(تم\s*(تعليق|إيقاف|تجميد)\s*(حسابك|الحساب)|حسابك\s*غير\s*آمن|سيتم\s*إلغاء\s*الحساب)/i,
      /(account\s*(has\s*been\s*)?(suspended|locked|deactivated)|unusual\s*(sign[-\s]?in|activity))/i,
    ],
  },
  {
    code: 'financial_request',
    label: 'طلب تحويل مالي أو معلومات بطاقة',
    severity: 'critical',
    weight: 28,
    patterns: [
      /(رقم\s*(ال)?بطاقة|cvv|تاريخ\s*الانتهاء|تحويل\s*مالي|حوّل\s*المبلغ|حوالة|بطاقة\s*هدايا|بطاقات\s*هدايا)/i,
      /(gift\s*card|wire\s*transfer|credit\s*card\s*number|cvv|iban|western\s*union)/i,
    ],
  },
  {
    code: 'impersonation',
    label: 'انتحال جهة رسمية أو بنك أو شركة',
    severity: 'high',
    weight: 20,
    patterns: [
      /(البنك|الأحوال|أبشر|الجوازات|وزارة|الضمان|المخابرات|الشرطة|شركة\s*الاتصالات|stc|موبايلي|zain|الراجحي|الأهلي|الرياض\s*البنك|paypal|apple|microsoft|amazon|whatsapp|dhl|aramex)/i,
    ],
  },
  {
    code: 'link_present',
    label: 'الرسالة تحتوي روابط',
    severity: 'medium',
    weight: 10,
    patterns: [/(https?:\/\/\S+|www\.\S+|bit\.ly\/\S+|t\.co\/\S+)/i],
  },
  {
    code: 'shortened_link',
    label: 'رابط مختصر يخفي الوجهة',
    severity: 'medium',
    weight: 12,
    patterns: [/(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|cutt\.ly|rb\.gy)\b/i],
  },
  {
    code: 'generic_greeting',
    label: 'تحية عامة غير شخصية',
    severity: 'low',
    weight: 6,
    patterns: [/(عزيزي\s*(ال)?عميل|عميلنا\s*العزيز|عزيزي\s*(ال)?مستخدم|مرحباً\s*بك\s*في\s*حسابك)/i],
  },
  {
    code: 'secrecy',
    label: 'طلب سرية أو عدم إخبار أحد',
    severity: 'medium',
    weight: 12,
    patterns: [/(لا\s*تخبر\s*أحد|بسرية\s*تامة|بينك\s*وبيني|لا\s*تشارك\s*هذا\s*الرمز)/i],
  },
  {
    code: 'prize_bait',
    label: 'وعد بجائزة أو ربح مفاجئ',
    severity: 'medium',
    weight: 12,
    patterns: [/(مبروك|فزت|رابح|جائزة|هدية\s*مجانية|ربح\s*مضمون|money\s*transfer|you\s*won|prize)/i],
  },
  {
    code: 'contact_method',
    label: 'رقم تواصل أو رابط واتساب غريب',
    severity: 'low',
    weight: 6,
    patterns: [/(واتساب|whatsapp\s*(number)?\s*[:+]?\d|05\d{8}|\+9665\d{8})/i],
  },
  {
    code: 'spelling_issues',
    label: 'أخطاء أو ركاكة في الصياغة',
    severity: 'low',
    weight: 5,
    patterns: [/(المصرف\s*الرئسي|احترام\s*العالمي|رجاءا\s*القيا)/i],
  },
]

export function extractLinks(text: string): string[] {
  const matches = text.match(/(https?:\/\/[^\s<>"')\]]+|www\.[^\s<>"')\]]+)/gi) || []
  return Array.from(new Set(matches.map((item) => item.replace(/[.,،;؛]+$/, '')))).slice(0, 20)
}

export function analyzeMessage(text: string): MessageAnalysis {
  const content = text.trim()
  const indicators: MessageIndicator[] = []
  let score = 0

  for (const rule of RULES) {
    for (const pattern of rule.patterns) {
      const match = pattern.exec(content)
      if (match) {
        const evidence = match[0].trim()
        indicators.push({
          code: rule.code,
          label: rule.label,
          severity: rule.severity,
          evidence: evidence.length > 90 ? `${evidence.slice(0, 90)}…` : evidence,
        })
        score += rule.weight
        break
      }
    }
  }

  const links = extractLinks(content)
  if (links.length > 2) {
    indicators.push({
      code: 'multiple_links',
      label: 'عدة روابط داخل نفس الرسالة',
      severity: 'medium',
      evidence: `تحتوي الرسالة على ${links.length} روابط.`,
    })
    score += 6
  }

  // Common phishing asks: "أرسل الرمز" / "شارك الكود"
  if (/(أرسل|ارسل|شارك|زودني|أعطني|send|share)\s*(لي)?\s*(ال)?(رمز|كود|رمز التحقق|المعلومات)/i.test(content)) {
    const exists = indicators.some((item) => item.code === 'credential_request')
    if (!exists) {
      indicators.push({
        code: 'credential_request',
        label: 'طلب إرسال رمز أو معلومات حساسة',
        severity: 'critical',
        evidence: 'صيغة تطلب مشاركة رمز أو بيانات دخول.',
      })
      score += 30
    }
  }

  score = Math.min(100, score)

  let verdict: MessageAnalysis['verdict'] = 'low_signals'
  let verdictLabel = 'لا تظهر مؤشرات قوية'
  if (score >= 55) {
    verdict = 'likely_phishing'
    verdictLabel = 'مؤشرات قوية على تصيد أو احتيال'
  } else if (score >= 28) {
    verdict = 'suspicious'
    verdictLabel = 'رسالة مشبوهة تستدعي الحذر'
  } else if (score >= 12) {
    verdict = 'unclear'
    verdictLabel = 'مؤشرات محدودة — لا يمكن الجزم'
  }

  const hasCritical = indicators.some((item) => item.severity === 'critical')
  const hasHigh = indicators.some((item) => item.severity === 'high')
  const severity: Severity = hasCritical ? 'critical' : hasHigh ? 'high' : score >= 20 ? 'medium' : indicators.length > 0 ? 'low' : 'none'

  const recommendations: string[] = []
  if (verdict === 'likely_phishing' || verdict === 'suspicious') {
    recommendations.push('لا تضغط على أي رابط في الرسالة ولا تردّ عليها.')
    recommendations.push('لا تشارك كلمات المرور أو رموز التحقق (OTP) مع أي طرف، حتى لو ادّعى أنه من جهة رسمية.')
    recommendations.push('تحقق من الجهة عبر القناة الرسمية المعروفة لديك (التطبيق الرسمي أو رقم خدمة العملاء المنشور).')
    recommendations.push('أبلغ الجهة المنتحَلة ووحدة الأمن السيبراني المختصة، واحظر المرسل.')
  } else if (verdict === 'unclear') {
    recommendations.push('تعامل مع الرسالة بحذر ولا تفتح روابطها قبل التحقق من المرسل عبر قناة مستقلة.')
    recommendations.push('إذا كانت الرسالة من جهة رسمية، ادخل إلى حسابك من التطبيق أو الموقع الرسمي مباشرة.')
  } else {
    recommendations.push('لم تظهر مؤشرات معروفة، لكن هذا لا يضمن أن المرسل صادق. ابقَ حذرًا مع أي طلب بيانات أو دفع.')
    recommendations.push('افحص أي رابط داخل الرسالة عبر أداة فحص الروابط في حِرْز قبل فتحه.')
  }

  return { verdict, verdictLabel, severity, score, indicators, links, recommendations }
}
