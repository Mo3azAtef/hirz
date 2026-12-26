import { KeyRound, Lock, Mail, ShieldCheck, Smartphone, UserCog } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SectionSubnav } from '@/components/section-subnav'
import { PasswordTools } from '@/components/accounts/password-tools'

export const metadata = { title: 'حماية الحسابات والخصوصية' }

const GUIDES = [
  {
    icon: Smartphone,
    title: 'المصادقة الثنائية (2FA)',
    steps: [
      'فعّلها أولًا على البريد الإلكتروني، فهو مفتاح استعادة بقية الحسابات.',
      'فضّل تطبيقات المصادقة أو مفاتيح الأمان على رسائل SMS عند توفّرها.',
      'احفظ رموز الاستعادة الاحتياطية في مكان آمن دون حفظها كصورة على الهاتف.',
      'لا تشارك رمز التحقق مع أي شخص، حتى لو ادّعى أنه موظف دعم.',
    ],
  },
  {
    icon: Mail,
    title: 'حماية البريد الإلكتروني',
    steps: [
      'استخدم كلمة مرور فريدة وطويلة للبريد لا تستعملها في أي خدمة أخرى.',
      'افحص نطاق المرسل بدقة؛ المرسل قد ينتحل اسم جهة رسمية.',
      'لا تفتح مرفقات غير متوقعة، خصوصًا ملفات Office أو الأرشيفات المضغوطة.',
      'فعّل التنبيهات لعمليات الدخول من أجهزة أو أماكن جديدة.',
    ],
  },
  {
    icon: UserCog,
    title: 'استرداد الحسابات',
    steps: [
      'حدّث رقم الهاتف والبريد البديلين في كل حساب مهم.',
      'راجع رموز الاستعادة بعد أي تغيير في الجهاز أو الرقم.',
      'احذر من رسائل «استعادة الحساب» غير المتوقعة؛ ادخل للموقع الرسمي بنفسك.',
    ],
  },
  {
    icon: Lock,
    title: 'إدارة كلمات المرور',
    steps: [
      'استخدم مدير كلمات مرور موثوقًا لتوليد كلمات فريدة لكل خدمة.',
      'لا تحفظ كلمات المرور في الملاحظات أو ملفات نصية أو محادثات.',
      'غيّر كلمة المرور فورًا إذا ظهرت في تسريب أو استخدمتها في أكثر من مكان.',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'مراجعة الأجهزة المسجلة',
    steps: [
      'راجع قائمة «الأجهزة النشطة» في حساباتك واحذف الأجهزة التي لا تعرفها.',
      'سجّل خروجك من الأجهزة العامة، ولا تحفظ جلساتك عليها.',
      'فعّل قفل الشاشة والمصادقة البيومترية على هاتفك.',
    ],
  },
  {
    icon: KeyRound,
    title: 'صلاحيات التطبيقات المرتبطة',
    steps: [
      'افتح إعدادات «التطبيقات المرتبطة» في حسابات التواصل والبريد.',
      'احذف كل تطبيق لم تعد تستخدمه أو لا تعرف مصدره.',
      'راجع التطبيقات التي تملك صلاحية القراءة والكتابة قبل منحها لأي خدمة جديدة.',
    ],
  },
]

export default function AccountsPage() {
  return (
    <div>
      <PageHeader
        icon={KeyRound}
        eyebrow="حماية الحسابات والخصوصية"
        title="مختبر كلمات المرور وتأمين الحسابات"
        description="قِس قوة كلمات مرورك محليًا، وتحقّق مما إذا ظهرت في التسريبات دون إرسالها، وولّد كلمات مرور قوية، ثم اتبع إرشادات تأمين الحسابات خطوة بخطوة."
      />
      <SectionSubnav section="accounts" />

      <div className="space-y-8">
        <PasswordTools />

        <section aria-labelledby="guides-title">
          <h2 id="guides-title" className="mb-4 text-lg font-bold">
            إرشادات تأمين الحسابات
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {GUIDES.map((guide) => (
              <details key={guide.title} className="card-surface group p-5 open:border-primary/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                  <span className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-1/70 text-primary">
                      <guide.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold">{guide.title}</span>
                  </span>
                  <span className="text-xs text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true">
                    ▾
                  </span>
                </summary>
                <ul className="mt-4 space-y-2">
                  {guide.steps.map((step) => (
                    <li key={step} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
