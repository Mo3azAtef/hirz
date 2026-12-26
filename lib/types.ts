export type Role = 'user' | 'admin'
export type AccountStatus = 'active' | 'suspended'

export interface Profile {
  id: string
  display_name: string
  role: Role
  status: AccountStatus
  created_at: string
}

export type ScanType = 'file' | 'url' | 'domain' | 'ip' | 'qr' | 'message' | 'image'
export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'none' | 'unknown'

export interface ScanRecord {
  id: string
  user_id: string
  type: ScanType
  target: string
  target_detail: string | null
  verdict: string
  severity: Severity
  source: string
  summary: Record<string, unknown>
  created_at: string
}

export interface SourceResult {
  source: string
  label: string
  status: 'ok' | 'not_found' | 'not_configured' | 'error'
  verdict?: string
  detail?: string
  raw?: Record<string, unknown>
}

export interface ScanReport {
  type: ScanType
  target: string
  targetDetail?: string
  verdict: string
  severity: Severity
  source: string
  sources: SourceResult[]
  reasons: string[]
  recommendations: string[]
  meta?: Record<string, unknown>
  createdAt: string
}

export type ReportStatus = 'new' | 'reviewing' | 'verified' | 'unconfirmed' | 'rejected' | 'closed'

export const REPORT_TYPE_LABELS: Record<string, string> = {
  phishing_link: 'رابط تصيد',
  fraud_page: 'صفحة احتيال',
  phishing_message: 'رسالة تصيد',
  impersonation: 'انتحال جهة رسمية',
  fraud_attempt: 'محاولة احتيال',
  digital_threat: 'تهديد رقمي',
  other: 'أخرى',
}

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  new: 'جديد',
  reviewing: 'قيد المراجعة',
  verified: 'تم التحقق',
  unconfirmed: 'غير مؤكد',
  rejected: 'مرفوض',
  closed: 'مغلق',
}

export const SEVERITY_LABELS: Record<Severity, string> = {
  critical: 'حرج',
  high: 'مرتفع',
  medium: 'متوسط',
  low: 'منخفض',
  none: 'لا يوجد',
  unknown: 'غير معروف',
}

export const SCAN_TYPE_LABELS: Record<ScanType, string> = {
  file: 'ملف',
  url: 'رابط',
  domain: 'نطاق',
  ip: 'عنوان IP',
  qr: 'رمز QR',
  message: 'رسالة',
  image: 'صورة',
}
