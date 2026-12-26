import Link from 'next/link'
import { ArrowLeft, FileSearch, Globe, Info, Link2, MessageSquareWarning, QrCode, ScanSearch } from 'lucide-react'
import { PageHeader } from '@/components/page-header'

export const metadata = { title: 'مركز الفحص السيبراني' }

const TOOLS = [
  {
    href: '/scan/file',
    title: 'فحص الملفات',
    description: 'تحقق من النوع الحقيقي للملف، واحسب بصمته، ثم ارفعه كاملًا (حتى 4 ميجابايت) إلى Kaspersky OpenTIP لفحصه.',
    icon: FileSearch,
    tag: 'رفع وفحص كامل',
  },
  {
    href: '/scan/url',
    title: 'فحص الروابط',
    description: 'تحليل بنية الرابط واستخراج النطاق والاستعلام عن Kaspersky OpenTIP وURLhaus ثم دمج النتائج.',
    icon: Link2,
    tag: 'مصدران + تحليل',
  },
  {
    href: '/scan/message',
    title: 'تحليل الرسائل',
    description: 'رصد مؤشرات التصيد والهندسة الاجتماعية في الرسائل والبريد النصي مع شرح مفهوم.',
    icon: MessageSquareWarning,
    tag: 'قواعد + ذكاء اصطناعي',
  },
  {
    href: '/scan/qr',
    title: 'فحص رمز QR',
    description: 'اقرأ الرمز من صورة أو الكاميرا، واعرض محتواه ثم افحص الرابط المستخرج قبل فتحه.',
    icon: QrCode,
    tag: 'كاميرا أو صورة',
  },
  {
    href: '/scan/domain',
    title: 'النطاق وعنوان IP',
    description: 'تحقق من سمعة النطاقات وعناوين IP عبر Kaspersky OpenTIP مع مؤشرات بنيوية.',
    icon: Globe,
    tag: 'Domain / IP',
  },
]

export default function ScanHubPage() {
  return (
    <div>
      <PageHeader
        icon={ScanSearch}
        eyebrow="مركز الفحص السيبراني"
        title="افحص ما يريبك قبل أن تفتحه أو تثق به"
        description="خمس أدوات فحص مترابطة: ملفات، روابط، رسائل مشبوهة، رموز QR، ونطاقات وعناوين IP. كل أداة توضّح مصادرها وحدود نتيجتها، ولا تعرض النتيجة غير المعروفة على أنها آمنة."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TOOLS.map((tool) => {
          const Icon = tool.icon
          return (
            <Link
              key={tool.href}
              href={tool.href}
              className="group card-surface flex flex-col gap-4 p-5 transition-all hover:border-primary/35 hover:bg-surface-2/70"
            >
              <div className="flex items-start justify-between">
                <span className="flex size-11 items-center justify-center rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/20 to-brand-violet/15 text-primary">
                  <Icon className="size-5.5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-border bg-surface-1/70 px-2.5 py-1 text-[11px] text-muted-foreground">
                  {tool.tag}
                </span>
              </div>
              <div className="flex-1">
                <h2 className="text-base font-bold">{tool.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{tool.description}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                افتح الأداة
                <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          )
        })}
      </div>

      <div className="mt-7 flex items-start gap-3 rounded-2xl border border-border bg-surface-1/50 p-4 text-sm leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <p className="font-medium text-foreground">كيف تُدمج النتائج؟</p>
          <p className="mt-1">
            التحليل البنيوي (شكل الرابط، امتداد الملف، الكلمات المشبوهة) يُنفَّذ دائمًا. أما الاستعلامات الخارجية فتعتمد على
            إعداد مفاتيح Kaspersky OpenTIP وURLhaus على الخادم؛ إن لم تكن مهيأة ستظهر بوضوح كـ«غير مهيأة» ولن تُستبدل بنتيجة
            وهمية. تُرفع الملفات المفحوصة كاملةً (بحد أقصى 4 ميجابايت) إلى Kaspersky OpenTIP ولا تُخزَّن على خادمنا، والروابط لا تُفتح من الخادم.
          </p>
          <Link href="/how-it-works" className="mt-2 inline-block text-primary hover:underline">
            اقرأ كيف يعمل حِرْز وحدود كل أداة
          </Link>
        </div>
      </div>
    </div>
  )
}
