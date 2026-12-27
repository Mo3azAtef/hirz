import Link from 'next/link'
import {
  ArrowLeft,
  Bot,
  Fish,
  Flag,
  GraduationCap,
  Link2,
  Newspaper,
  ScanSearch,
  ShieldCheck,
  Siren,
  Sparkles,
} from 'lucide-react'
import { LogoMark } from '@/components/brand/logo'
import { StatCard } from '@/components/stat-card'
import { VerdictPill } from '@/components/verdict-badge'
import { ServicesGrid } from '@/components/workspace/services-grid'
import { getCurrentProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { SCAN_TYPE_LABELS, type ScanRecord, type ScanType } from '@/lib/types'
import { verdictLabel, verdictTone } from '@/lib/verdict-labels'

export const metadata = { title: 'مساحة العمل' }

const QUICK_ACTIONS = [
  { href: '/scan/url', label: 'افحص رابطًا', icon: Link2 },
  { href: '/scan/file', label: 'افحص ملفًا', icon: ScanSearch },
  { href: '/fact-check', label: 'تحقق من خبر', icon: Newspaper },
  { href: '/phishing', label: 'تدرّب على التصيد', icon: Fish },
  { href: '/assistant', label: 'اسأل المساعد', icon: Bot },
]

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const params = await searchParams
  const { user, profile } = await getCurrentProfile()

  let recentScans: ScanRecord[] = []
  let stats: { scans: number; lessons: number; reports: number; assessments: number } | null = null

  if (user) {
    const supabase = await createClient()
    const [scansResult, scanCount, lessonsCount, reportsCount, assessmentsCount] = await Promise.all([
      supabase
        .from('scan_history')
        .select('id, user_id, type, target, target_detail, verdict, severity, source, summary, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(6),
      supabase.from('scan_history').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('lesson_progress').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('threat_reports').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('security_assessments').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
    ])
    recentScans = (scansResult.data as ScanRecord[] | null) ?? []
    stats = {
      scans: scanCount.count ?? 0,
      lessons: lessonsCount.count ?? 0,
      reports: reportsCount.count ?? 0,
      assessments: assessmentsCount.count ?? 0,
    }
  }

  const displayName = profile?.display_name || user?.email?.split('@')[0] || null

  return (
    <div className="space-y-9">
      {params.denied === 'admin' && (
        <div role="alert" className="rounded-2xl border border-verdict-critical/30 bg-verdict-critical/10 px-4 py-3 text-sm text-verdict-critical">
          لوحة الإدارة متاحة لحساب المدير فقط. تم إرجاعك إلى مساحة العمل.
        </div>
      )}

      {/* Hero band */}
      <section className="card-surface relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 grid-pattern opacity-70" aria-hidden="true" />
        <div className="pointer-events-none absolute -top-24 -start-24 size-72 rounded-full bg-brand-violet/15 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 flex items-center gap-3">
              <LogoMark size={44} />
              <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary">
                منصة الأمن السيبراني والمواطنة الرقمية
              </span>
            </div>
            <h1 className="text-2xl font-bold leading-tight text-balance sm:text-3xl">
              {displayName ? (
                <>
                  أهلًا <span className="text-gradient">{displayName}</span>، جاهز لفحص شيء اليوم؟
                </>
              ) : (
                <>
                  مساحة عمل <span className="text-gradient">حِرْز</span>
                </>
              )}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
              افحص الروابط والملفات والرسائل، احمِ حساباتك وخصوصيتك، تحقّق من الأخبار قبل مشاركتها، تدرّب على كشف رسائل
              التصيد والعب لعبة حارس البيانات، وتعلّم كيف تتعامل مع الحوادث الرقمية — كل ذلك في مكان واحد. الأدوات العامة
              متاحة للزائر، وتسجيل الدخول يحفظ سجلك وتقاريرك وتقدمك ونتائج تدريبك.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {QUICK_ACTIONS.map((action) => {
                const Icon = action.icon
                return (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-1/80 px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {action.label}
                  </Link>
                )
              })}
            </div>
          </div>

          <div className="grid w-full max-w-xs shrink-0 gap-2.5">
            {[
              { icon: ShieldCheck, title: 'فحص فوري', text: 'روابط، ملفات، رموز QR ورسائل مشبوهة' },
              { icon: Newspaper, title: 'تحقق موثّق', text: 'تصنيف واضح مع مصادر قابلة للمراجعة' },
              { icon: GraduationCap, title: 'تعلّم مستمر', text: 'أكاديمية ومحاكي تصيد ولعبة تفاعلية' },
            ].map((item) => (
              <div key={item.title} className="flex items-center gap-3 rounded-xl border border-border bg-background/50 px-3.5 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                  <item.icon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-px hairline-gradient" aria-hidden="true" />
      </section>

      {/* Real stats for signed-in users */}
      {user && stats && (
        <section aria-label="إحصاءاتك">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="عمليات الفحص المحفوظة" value={stats.scans} icon={ScanSearch} tone="primary" />
            <StatCard label="دروس مكتملة" value={stats.lessons} icon={GraduationCap} />
            <StatCard label="بلاغات مقدمة" value={stats.reports} icon={Flag} />
            <StatCard label="تقييمات منجزة" value={stats.assessments} icon={ShieldCheck} tone="safe" />
          </div>
        </section>
      )}

      {!user && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/[0.06] p-5">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">تسجيل الدخول يفتح لك تجربة كاملة</p>
              <p className="mt-1 text-sm text-muted-foreground">
                حفظ سجل الفحوصات، متابعة تقدمك في الأكاديمية، إدارة بلاغاتك، وسجلات الرفاه الرقمي.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/auth/sign-up" className="brand-gradient rounded-xl px-4 py-2 text-sm font-semibold text-[#04121f]">
              إنشاء حساب
            </Link>
            <Link
              href="/auth/login"
              className="rounded-xl border border-border bg-surface-1/70 px-4 py-2 text-sm font-medium hover:border-white/20"
            >
              تسجيل الدخول
            </Link>
          </div>
        </section>
      )}

      <ServicesGrid />

      {/* Recent scans + quick paths */}
      <section className="grid gap-5 lg:grid-cols-5">
        <div className="card-surface p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">أحدث عمليات الفحص</h2>
            {user && (
              <Link href="/reports" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                كل السجلات <ArrowLeft className="size-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          {!user && (
            <p className="rounded-xl border border-border bg-surface-1/50 px-4 py-5 text-sm leading-relaxed text-muted-foreground">
              سجل الفحوصات يظهر بعد تسجيل الدخول. يمكنك الآن استخدام أي أداة فحص وستحصل على النتيجة كاملة، وإذا أنشأت
              حسابًا بعد ذلك سنحفظ لك الفحوصات القادمة تلقائيًا.
            </p>
          )}

          {user && recentScans.length === 0 && (
            <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
              <p className="text-sm text-muted-foreground">لم تُجرِ أي فحص بعد. ابدأ بأول فحص وسيظهر هنا.</p>
              <Link
                href="/scan/url"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
              >
                <Link2 className="size-3.5" aria-hidden="true" /> افحص رابطًا
              </Link>
            </div>
          )}

          {user && recentScans.length > 0 && (
            <ul className="divide-y divide-border">
              {recentScans.map((scan) => (
                <li key={scan.id} className="flex items-center gap-3 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-1/70 text-xs font-semibold text-muted-foreground">
                    {SCAN_TYPE_LABELS[scan.type as ScanType]?.slice(0, 2) ?? 'فحص'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" dir="ltr">
                      {scan.target}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {SCAN_TYPE_LABELS[scan.type as ScanType] ?? scan.type} ·{' '}
                      {new Date(scan.created_at).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <VerdictPill
                    tone={
                      scan.severity === 'critical' || scan.severity === 'high'
                        ? 'danger'
                        : scan.severity === 'none'
                          ? 'safe'
                          : 'neutral'
                    }
                  >
                    <span className={verdictTone(scan.severity as never)}>
                      {verdictLabel(scan.verdict, scan.type as ScanType)}
                    </span>
                  </VerdictPill>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card-surface p-5 lg:col-span-2">
          <h2 className="mb-3 text-lg font-bold">عندك مشكلة الآن؟</h2>
          <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
            إذا كنت تعتقد أن حسابك اخترق أو فتحت رابطًا مشبوهًا، ابدأ فورًا بخطوات الاحتواء المرتبة حسب نوع الحادث.
          </p>
          <div className="space-y-2">
            <Link
              href="/incident"
              className="flex items-center justify-between gap-3 rounded-xl border border-verdict-critical/25 bg-verdict-critical/[0.07] px-4 py-3 text-sm font-medium transition-colors hover:border-verdict-critical/50"
            >
              <span className="flex items-center gap-2">
                <Siren className="size-4 text-verdict-critical" aria-hidden="true" /> مركز الاستجابة للحوادث
              </span>
              <ArrowLeft className="size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
            <Link
              href="/report"
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-1/50 px-4 py-3 text-sm font-medium transition-colors hover:border-primary/35"
            >
              <span className="flex items-center gap-2">
                <Flag className="size-4 text-primary" aria-hidden="true" /> الإبلاغ عن تهديد
              </span>
              <ArrowLeft className="size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
            <Link
              href="/assessment"
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-1/50 px-4 py-3 text-sm font-medium transition-colors hover:border-primary/35"
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" aria-hidden="true" /> قيّم أمانك الرقمي في دقيقتين
              </span>
              <ArrowLeft className="size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
