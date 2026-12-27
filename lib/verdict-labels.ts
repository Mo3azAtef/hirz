import type { Severity } from '@/lib/types'

export const VERDICT_LABELS: Record<string, string> = {
  // File
  malware: 'برمجية ضارة مكتشفة',
  adware_or_suspicious: 'برمجيات إعلانية أو مشبوهة',
  possibly_suspicious: 'قد يكون مشبوهًا',
  clean: 'لا يوجد تهديد معروف',
  unknown: 'غير معروف / لا توجد بيانات',
  error: 'تعذر إكمال الفحص',
  not_scanned: 'لم يكتمل الفحص الخارجي',
  scan_in_progress: 'الفحص ما زال جاريًا لدى Kaspersky',
  no_data: 'لا توجد بصمة مطابقة',
  suspicious_structure: 'بنية ملف غير متوقعة',
  // URL / domain / IP
  malicious: 'ضار أو خبيث',
  suspicious: 'مشبوه',
  caution: 'يستدعي الحذر',
  suspicious_signals: 'مؤشرات اشتباه',
  unclear: 'غير حاسم',
  // Message
  likely_phishing: 'تصيد أو احتيال محتمل',
  // Fact check
  true: 'صحيح',
  partly_true: 'صحيح جزئيًا',
  misleading: 'مضلل',
  false: 'غير صحيح',
  unproven: 'غير مثبت',
  outdated: 'قديم أو خارج السياق',
  needs_more_evidence: 'يحتاج إلى مزيد من الأدلة',
}

const FILE_INCONCLUSIVE_VERDICTS = new Set(['unknown', 'scan_in_progress'])

export function verdictLabel(verdict: string, type?: string) {
  if (type === 'file' && FILE_INCONCLUSIVE_VERDICTS.has(verdict)) {
    return 'لم يعثر الموقع على تهديدات حتى الآن'
  }
  return VERDICT_LABELS[verdict] ?? verdict
}

export function verdictTone(severity: Severity): string {
  switch (severity) {
    case 'critical':
      return 'text-verdict-critical'
    case 'high':
      return 'text-verdict-high'
    case 'medium':
      return 'text-verdict-medium'
    case 'low':
      return 'text-verdict-low'
    case 'none':
      return 'text-verdict-safe'
    default:
      return 'text-verdict-unknown'
  }
}
