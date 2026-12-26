import { ShieldCheck } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SectionSubnav } from '@/components/section-subnav'
import { AssessmentRunner } from '@/components/assessment/assessment-runner'
import { DigitalFootprint } from '@/components/privacy/digital-footprint'
import { DataAssistant } from '@/components/privacy/data-assistant'
import { getCurrentUser } from '@/lib/auth'

export const metadata = { title: 'مركز الخصوصية' }

const GUIDES = [
  {
    title: 'على الهاتف',
    points: [
      'راجع أذونات الموقع والكاميرا والمايك والصور في إعدادات الخصوصية.',
      'اجعل الموقع «أثناء الاستخدام فقط» أو «تقريبي» للتطبيقات التي لا تحتاجه بدقة.',
      'راجع النسخ الاحتياطي ولا ترفع مستندات حساسة إلى خدمات سحابية دون تشفير.',
    ],
  },
  {
    title: 'في المتصفح',
    points: [
      'امسح ملفات تعريف الارتباط دوريًا أو استخدم حظر تتبّع صارم.',
      'لا تحفظ كلمات المرور في المتصفح المشترك؛ استخدم مدير كلمات مرور.',
      'تأكد من HTTPS قبل إدخال أي بيانات، وتجنّب إضافات المتصفح مجهولة المصدر.',
    ],
  },
  {
    title: 'في الحسابات',
    points: [
      'راجع «من يمكنه رؤية منشوراتك» و«الأجهزة النشطة» و«التطبيقات المرتبطة».',
      'أزل معلومات شخصية من الملفات الشخصية العامة (رقم الهاتف، العنوان، تاريخ الميلاد).',
      'فعّل المصادقة الثنائية وحدّث بيانات الاستعادة.',
    ],
  },
  {
    title: 'في التطبيقات',
    points: [
      'اقرأ سياسة الخصوصية بسرعة: ما البيانات التي تُجمع؟ ولمن تُشارك؟',
      'فضّل التطبيقات التي تسمح بالاستخدام دون حساب أو بأقل بيانات.',
      'احذف التطبيقات التي لم تعد تستخدمها وسحب صلاحياتها.',
    ],
  },
]

export default async function PrivacyPage() {
  const user = await getCurrentUser()

  return (
    <div>
      <PageHeader
        icon={ShieldCheck}
        eyebrow="مركز حماية الخصوصية والبيانات"
        title="بياناتك الشخصية: اعرف أثرها ثم احمها"
        description="قيّم عادات الخصوصية لديك، افهم بصمتك الرقمية، اسأل عن المخاطر قبل مشاركة معلوماتك، واستعرض أدلة عملية لحماية بياناتك على الهاتف والمتصفح والحسابات والتطبيقات."
      />
      <SectionSubnav section="accounts" />

      <div className="space-y-8">
        <AssessmentRunner kind="privacy" signedIn={Boolean(user)} />
        <DigitalFootprint />
        <DataAssistant />

        <section aria-labelledby="privacy-guides">
          <h2 id="privacy-guides" className="mb-4 text-lg font-bold">
            دليل الخصوصية الرقمية
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {GUIDES.map((guide) => (
              <div key={guide.title} className="card-surface p-5">
                <h3 className="mb-2 text-sm font-semibold">{guide.title}</h3>
                <ul className="space-y-2">
                  {guide.points.map((point) => (
                    <li key={point} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            تختلف أسماء الإعدادات وتوفرها بين الأجهزة والإصدارات والخدمات، لذا راجع دائمًا صفحات المساعدة الرسمية للجهة
            المعنية عند وجود اختلاف.
          </p>
        </section>
      </div>
    </div>
  )
}
