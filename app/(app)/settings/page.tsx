import Link from 'next/link'
import { Database, FileText, Globe, Settings, ShieldCheck, UserCog } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { ProfileForm } from '@/components/settings/profile-form'
import { requireUser } from '@/lib/auth'

export const metadata = { title: 'الملف الشخصي والإعدادات' }

const STORED_DATA = [
  { label: 'سجل الفحوصات', detail: 'نوع الفحص، الهدف، النتيجة، الأسباب والتوصيات. تُرفع الملفات المفحوصة إلى Kaspersky OpenTIP ولا نخزّنها، ولا يُحفظ محتوى الرسائل كاملًا.' },
  { label: 'نتائج التحقق من المعلومات', detail: 'مقتطف من النص أو الرابط، التصنيف، التقرير والمصادر التي استُند إليها.' },
  { label: 'البلاغات', detail: 'نوع البلاغ والرابط أو الوصف والتفاصيل التي أدخلتها، وحالة المراجعة وملاحظات الفريق إن وُجدت.' },
  { label: 'الأكاديمية', detail: 'الدروس المكتملة ونتائج الاختبارات.' },
  { label: 'محاكي التصيد واللعبة', detail: 'نتيجة كل جولة في محاكي رسائل التصيد واختياراتك لكل رسالة، ونتائج لعبة حارس البيانات (النقاط وأطول سلسلة والمدة).' },
  { label: 'الرفاه الرقمي', detail: 'سجلات وقت الاستخدام وجلسات التركيز والتحديات المنفذة.' },
  { label: 'التقييمات والحوادث', detail: 'نتائج فاحصي الخصوصية والأمان وخطط الاستجابة المحفوظة.' },
]

export default async function SettingsPage() {
  const { user, profile } = await requireUser('/settings')

  return (
    <div>
      <PageHeader
        icon={Settings}
        eyebrow="الملف الشخصي والإعدادات"
        title="حسابك وبياناتك"
        description="عدّل اسمك المعروض، راجع بيانات حسابك، واعرف بالضبط ما يُحفظ عنك في حِرْز وكيف تُعالج بياناتك."
      />

      <div className="space-y-5">
        <ProfileForm userId={user.id} initialName={profile?.display_name ?? ''} email={user.email ?? ''} />

        <section className="grid gap-4 lg:grid-cols-3">
          <div className="card-surface p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <UserCog className="size-4 text-primary" aria-hidden="true" /> حالة الحساب
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">الدور</dt>
                <dd>{profile?.role === 'admin' ? 'مدير النظام' : 'مستخدم'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">الحالة</dt>
                <dd className={profile?.status === 'active' ? 'text-verdict-safe' : 'text-verdict-critical'}>
                  {profile?.status === 'active' ? 'نشط' : 'موقوف'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">عضو منذ</dt>
                <dd>
                  {profile?.created_at
                    ? new Date(profile.created_at).toLocaleDateString('ar-SA', { dateStyle: 'medium' })
                    : '—'}
                </dd>
              </div>
            </dl>
            {profile?.role === 'admin' && (
              <Link href="/admin" className="mt-4 inline-flex text-sm text-primary hover:underline">
                الانتقال إلى لوحة الإدارة
              </Link>
            )}
          </div>

          <div className="card-surface p-5 lg:col-span-2">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Database className="size-4 text-primary" aria-hidden="true" /> ما الذي يُحفظ عنك؟
            </h2>
            <ul className="mt-3 space-y-2.5">
              {STORED_DATA.map((item) => (
                <li key={item.label} className="text-sm leading-relaxed">
                  <span className="font-medium text-foreground">{item.label}: </span>
                  <span className="text-muted-foreground">{item.detail}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              كلمات المرور الأصلية لا تُرسل إلى حِرْز ولا تُخزَّن؛ أدوات قوة كلمات المرور وفحص التسريب تعمل داخل متصفحك.
            </p>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <Link href="/privacy-policy" className="card-surface flex items-start gap-3 p-5 transition-colors hover:border-primary/35">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">سياسة الخصوصية</p>
              <p className="mt-1 text-xs text-muted-foreground">كيف تُعالج بياناتك وما حقوقك.</p>
            </div>
          </Link>
          <Link href="/how-it-works" className="card-surface flex items-start gap-3 p-5 transition-colors hover:border-primary/35">
            <FileText className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">كيف يعمل حِرْز؟</p>
              <p className="mt-1 text-xs text-muted-foreground">مصادر البيانات وحدود كل أداة ودور الذكاء الاصطناعي.</p>
            </div>
          </Link>
          <Link href="/sources" className="card-surface flex items-start gap-3 p-5 transition-colors hover:border-primary/35">
            <Globe className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">مصادر البيانات والتقنيات</p>
              <p className="mt-1 text-xs text-muted-foreground">قائمة المصادر الخارجية وحدود استخدامها.</p>
            </div>
          </Link>
        </section>
      </div>
    </div>
  )
}
