import {
  Activity,
  BadgeCheck,
  Bot,
  ClipboardList,
  FileSearch,
  FileText,
  Fish,
  Flag,
  Gamepad2,
  Globe,
  GraduationCap,
  HeartPulse,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Link2,
  MessageSquareWarning,
  Newspaper,
  QrCode,
  ScanSearch,
  Settings,
  ShieldCheck,
  Siren,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  href: string
  label: string
  description?: string
  icon: LucideIcon
}

export interface ServiceItem {
  href: string
  title: string
  description: string
  icon: LucideIcon
  category: string
  keywords: string[]
}

export const MAIN_NAV: NavItem[] = [
  { href: '/workspace', label: 'مساحة العمل', description: 'نظرة عامة وخدمات حِرْز', icon: LayoutDashboard },
  { href: '/scan', label: 'مركز الفحص السيبراني', description: 'ملفات، روابط، رسائل، QR، نطاقات', icon: ScanSearch },
  { href: '/accounts', label: 'حماية الحسابات والخصوصية', description: 'كلمات المرور والخصوصية والتقييم', icon: KeyRound },
  { href: '/fact-check', label: 'التحقق من المعلومات', description: 'أخبار وشائعات وصور وروابط', icon: Newspaper },
  { href: '/assistant', label: 'المساعد الذكي', description: 'إجابات وتفسير التقارير', icon: Bot },
  { href: '/academy', label: 'أكاديمية المواطنة الرقمية', description: 'دروس واختبارات وشارات', icon: GraduationCap },
  { href: '/phishing', label: 'محاكي رسائل التصيد', description: 'تدرّب على كشف التصيد الاحتيالي', icon: Fish },
  { href: '/games', label: 'لعبة حارس البيانات', description: 'لعبة أمن سيبراني للأطفال بالنقاط', icon: Gamepad2 },
  { href: '/wellbeing', label: 'الرفاه الرقمي', description: 'وقت الاستخدام والتركيز والتحديات', icon: HeartPulse },
  { href: '/incident', label: 'الاستجابة للحوادث والإبلاغ', description: 'خطوات الاستجابة والتبليغ', icon: Siren },
  { href: '/reports', label: 'التقارير وسجل النشاط', description: 'سجل الفحوصات والبلاغات', icon: FileText },
  { href: '/settings', label: 'الملف الشخصي والإعدادات', description: 'بيانات الحساب والخصوصية', icon: Settings },
]

export const ACCOUNT_SUBNAV: NavItem[] = [
  { href: '/accounts', label: 'مختبر كلمات المرور', icon: KeyRound },
  { href: '/privacy', label: 'مركز الخصوصية', icon: ShieldCheck },
  { href: '/assessment', label: 'فاحص الأمان الشخصي', icon: ClipboardList },
]

export const PLAY_SUBNAV: NavItem[] = [
  { href: '/phishing', label: 'محاكي التصيد الاحتيالي', icon: Fish },
  { href: '/games', label: 'لعبة حارس البيانات', icon: Gamepad2 },
]

export const INCIDENT_SUBNAV: NavItem[] = [
  { href: '/incident', label: 'مركز الاستجابة للحوادث', icon: Siren },
  { href: '/report', label: 'الإبلاغ عن تهديد', icon: Flag },
]

export const ADMIN_NAV: NavItem[] = [
  { href: '/admin', label: 'نظرة عامة', icon: LayoutDashboard },
  { href: '/admin/users', label: 'المستخدمون', icon: Users },
  { href: '/admin/reports', label: 'البلاغات', icon: Flag },
  { href: '/admin/academy', label: 'الأكاديمية', icon: GraduationCap },
  { href: '/admin/content', label: 'المحتوى والتنبيهات', icon: FileText },
  { href: '/admin/audit', label: 'سجل التدقيق', icon: Activity },
]

export const FOOTER_LINKS: NavItem[] = [
  { href: '/how-it-works', label: 'كيف يعمل حِرْز؟', icon: BadgeCheck },
  { href: '/sources', label: 'مصادر البيانات والتقنيات', icon: Globe },
  { href: '/privacy-policy', label: 'سياسة الخصوصية', icon: ShieldCheck },
]

export const SERVICES: ServiceItem[] = [
  {
    href: '/scan/file',
    title: 'فحص الملفات',
    description: 'احسب بصمة SHA-256 وتحقّق من نوع الملف الحقيقي وسمعته عبر Kaspersky OpenTIP.',
    icon: FileSearch,
    category: 'الفحص السيبراني',
    keywords: ['ملف', 'فيروس', 'بصمة', 'sha256', 'file', 'malware'],
  },
  {
    href: '/scan/url',
    title: 'فحص الروابط',
    description: 'تحليل الرابط والنطاق عبر Kaspersky وURLhaus مع مؤشرات ومخاطر عملية.',
    icon: Link2,
    category: 'الفحص السيبراني',
    keywords: ['رابط', 'لينك', 'تصيد', 'url', 'link', 'phishing'],
  },
  {
    href: '/scan/message',
    title: 'تحليل الرسائل المشبوهة',
    description: 'كشف مؤشرات التصيد والهندسة الاجتماعية في الرسائل والبريد النصي.',
    icon: MessageSquareWarning,
    category: 'الفحص السيبراني',
    keywords: ['رسالة', 'بريد', 'sms', 'تصيد', 'message', 'scam'],
  },
  {
    href: '/scan/qr',
    title: 'فحص رمز QR',
    description: 'اقرأ الرمز من صورة أو الكاميرا وافحص الرابط المستخرج قبل فتحه.',
    icon: QrCode,
    category: 'الفحص السيبراني',
    keywords: ['qr', 'كيو ار', 'باركود', 'رمز'],
  },
  {
    href: '/scan/domain',
    title: 'فحص النطاق وعنوان IP',
    description: 'تحقّق من سمعة النطاقات وعناوين IP ومؤشرات الخطر المرتبطة بها.',
    icon: Globe,
    category: 'الفحص السيبراني',
    keywords: ['نطاق', 'دومين', 'ip', 'domain', 'عنوان'],
  },
  {
    href: '/accounts',
    title: 'مختبر كلمات المرور',
    description: 'قوة كلمة المرور محليًا، فحص التسريبات عبر HIBP، ومولّد آمن.',
    icon: KeyRound,
    category: 'الحسابات والخصوصية',
    keywords: ['كلمة مرور', 'password', 'تسريب', 'hibp', 'مولد'],
  },
  {
    href: '/privacy',
    title: 'مركز الخصوصية',
    description: 'فاحص عادات الخصوصية، البصمة الرقمية، ومساعد حماية البيانات.',
    icon: ShieldCheck,
    category: 'الحسابات والخصوصية',
    keywords: ['خصوصية', 'بيانات', 'بصمة', 'privacy'],
  },
  {
    href: '/assessment',
    title: 'فاحص الأمان الشخصي',
    description: 'تقييم تفاعلي لعاداتك الرقمية مع توصيات وخطة تحسين.',
    icon: ClipboardList,
    category: 'الحسابات والخصوصية',
    keywords: ['تقييم', 'أمان', 'اختبار', 'assessment'],
  },
  {
    href: '/fact-check',
    title: 'التحقق من الأخبار والشائعات',
    description: 'تحقق من الادعاءات والصور والروابط الإخبارية بمصادر قابلة للمراجعة.',
    icon: Newspaper,
    category: 'التحقق والمعرفة',
    keywords: ['خبر', 'شائعة', 'تحقق', 'fact', 'fake', 'صورة'],
  },
  {
    href: '/assistant',
    title: 'المساعد السيبراني الذكي',
    description: 'اسأل عن المفاهيم السيبرانية وفسّر التقارير واحصل على خطوات حماية.',
    icon: Bot,
    category: 'التحقق والمعرفة',
    keywords: ['مساعد', 'ذكاء', 'ai', 'chat', 'سؤال'],
  },
  {
    href: '/academy',
    title: 'أكاديمية المواطنة الرقمية',
    description: 'مسارات تعليمية تفاعلية مع اختبارات وشارات وتتبّع للتقدم.',
    icon: GraduationCap,
    category: 'التعلّم والرفاه',
    keywords: ['أكاديمية', 'دروس', 'تعلم', 'academy', 'اختبار'],
  },
  {
    href: '/phishing',
    title: 'محاكي رسائل التصيد الاحتيالي',
    description: 'جولة تدريبية من 10 رسائل: صنّفها تصيد أم سليمة واعرف السبب ونتيجتك.',
    icon: Fish,
    category: 'التعلّم والرفاه',
    keywords: ['تصيد', 'phishing', 'محاكي', 'تدريب', 'رسالة', 'احتيال'],
  },
  {
    href: '/games',
    title: 'لعبة حارس البيانات',
    description: 'لعبة حركية للأطفال: التقط عناصر الأمان وتجنّب الفيروسات والمحتالين واجمع النقاط.',
    icon: Gamepad2,
    category: 'التعلّم والرفاه',
    keywords: ['لعبة', 'أطفال', 'game', 'نقاط', 'حارس البيانات', 'ترفيه'],
  },
  {
    href: '/wellbeing',
    title: 'الرفاه الرقمي',
    description: 'تتبّع وقت الاستخدام، مؤقت التركيز، وتحديات التوازن الرقمي.',
    icon: HeartPulse,
    category: 'التعلّم والرفاه',
    keywords: ['رفاه', 'وقت', 'تركيز', 'wellbeing', 'مؤقت'],
  },
  {
    href: '/incident',
    title: 'الاستجابة للحوادث',
    description: 'خطوات مرتبة حسب نوع الحادث: حساب مخترق، رابط مشبوه، احتيال وغيرها.',
    icon: Siren,
    category: 'الاستجابة والإبلاغ',
    keywords: ['حادث', 'اختراق', 'استجابة', 'incident', 'طوارئ'],
  },
  {
    href: '/report',
    title: 'الإبلاغ عن تهديد',
    description: 'أبلغ عن رابط أو صفحة أو رسالة مشبوهة لمراجعتها من فريق حِرْز.',
    icon: Flag,
    category: 'الاستجابة والإبلاغ',
    keywords: ['بلاغ', 'إبلاغ', 'تهديد', 'report'],
  },
  {
    href: '/reports',
    title: 'التقارير وسجل النشاط',
    description: 'سجل فحوصاتك وبلاغاتك وتقدمك التعليمي مع البحث والتصدير.',
    icon: FileText,
    category: 'الاستجابة والإبلاغ',
    keywords: ['تقارير', 'سجل', 'نشاط', 'history', 'pdf'],
  },
  {
    href: '/fact-check',
    title: 'فحص بيانات الصور',
    description: 'اقرأ البيانات الوصفية (EXIF) للصور وافهم حدودها قبل الحكم على المحتوى.',
    icon: ImageIcon,
    category: 'التحقق والمعرفة',
    keywords: ['صورة', 'exif', 'بيانات وصفية', 'image'],
  },
]
