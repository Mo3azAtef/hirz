import { ExternalLink, Globe } from 'lucide-react'
import { PageHeader } from '@/components/page-header'

export const metadata = { title: 'مصادر البيانات والتقنيات' }

const SOURCES = [
  {
    name: 'v0 (Vercel)',
    role: 'أداة مساعدة في التقنيات: تم الاستعانة بأداة الذكاء الاصطناعي v0 لبناء الموقع.',
    docs: 'https://v0.app',
    provides: 'توليد واجهات Next.js وReact، وكتابة مسارات API والتكاملات ومخططات قاعدة البيانات ضمن المشروع.',
    limits: 'مخرجات الذكاء الاصطناعي روجعت واختُبرت قبل النشر؛ المسؤولية عن المحتوى النهائي تقع على مطوّر الموقع.',
    key: 'لا',
    reviewed: '2026-12-26',
  },
  {
    name: 'Kaspersky OpenTIP',
    role: 'فحص الملفات المرفوعة كاملةً، وسمعة الروابط والنطاقات وعناوين IP.',
    docs: 'https://opentip.kaspersky.com/',
    provides: 'فحص الملفات عبر /api/v1/scan/file وقراءة النتيجة من /api/v1/getresult/file، وتصنيف المنطقة (Zone) وتفاصيل العناصر عبر /api/v1/search/hash|url|domain|ip.',
    limits: 'يتطلب مفتاح API صالحًا. تُرفع الملفات المفحوصة كاملةً (بحد أقصى 4 ميجابايت) إلى Kaspersky OpenTIP ولا نخزّنها نحن. قد يستغرق تصنيف الملفات الجديدة دقائق، والنتائج الرمادية أو غير المصنّفة تعني «غير معروف».',
    key: 'نعم — KASPERSKY_API_KEY (وKASPERSKY_API_KEY_2 احتياطي)',
    reviewed: '2026-12-26',
  },
  {
    name: 'URLhaus (abuse.ch)',
    role: 'مطابقة الرابط مع قائمة روابط توزيع البرمجيات الضارة والتصيد.',
    docs: 'https://urlhaus-api.abuse.ch/',
    provides: 'query_status (ok / no_results)، حالة الرابط، نوع التهديد، الوسوم، وتاريخ الإضافة.',
    limits: 'يتطلب Auth-Key. no_results لا تعني أن الرابط آمن. التغطية تركّز على الروابط النشطة المرتبطة بحملات ضارة.',
    key: 'نعم — URLHAUS_AUTH_KEY (وURLHAUS_AUTH_KEY_2 احتياطي)',
    reviewed: '2026-12-26',
  },
  {
    name: 'OpenRouter + INTELLECT-4 وبدائل مجانية',
    role: 'تحليل الرسائل المشبوهة، التحقق من المعلومات، تفسير المفاهيم، والمساعد الذكي.',
    docs: 'https://openrouter.ai/docs',
    provides: 'Chat Completions عبر OpenRouter بأقوى نموذج مجاني متاح حاليًا (prime-intellect/intellect-4:free)، وعند ازدحامه أو حدّه المؤقت يتحول تلقائيًا إلى نماذج مجانية احتياطية: z-ai/glm-5.3:free ثم nvidia/nemotron-3.5-super-vl:free ثم recursive/flint-v1.1:free، دون أدوات بحث ويب مدفوعة.',
    limits: 'يتطلب مفتاح OpenRouter صالحًا. النماذج المجانية قد ترفض الطلب مؤقتًا عند ازدحام المزوّد أو ينفد حدّها اليومي؛ لذلك تُجرَّب المفاتيح والنماذج الاحتياطية بالترتيب، ولا تظهر رسالة التعذر إلا إذا فشلت جميعها. قد يخطئ النموذج في التصنيف.',
    key: 'نعم — OPENROUTER_API_KEY_3 (ثم OPENROUTER_API_KEY_2 وOPENROUTER_API_KEY) وOPENROUTER_MODEL (واختياريًا OPENROUTER_FALLBACK_MODEL وOPENROUTER_FALLBACK_MODEL_2)',
    reviewed: '2026-12-26',
  },
  {
    name: 'Vercel AI Gateway',
    role: 'مسار بديل للذكاء الاصطناعي عند غياب مفاتيح OpenRouter، دون إدارة مفاتيح.',
    docs: 'https://vercel.com/docs/ai-gateway',
    provides: 'استدعاء نموذج بمعرّف مثل alibaba/qwen3.8-flash عبر AI SDK.',
    limits: 'يحتاج رصيدًا/تسجيل بطاقة على حساب Vercel. إذا لم يتوفر يعرض حِرْز رسالة «غير مفعّل» ولا يستبدل إجابة.',
    key: 'لا — مصادقة تلقائية عبر Vercel OIDC (مع رصيد)',
    reviewed: '2026-12-26',
  },
  {
    name: 'Have I Been Pwned — Pwned Passwords',
    role: 'معرفة ما إذا كانت كلمة المرور ظهرت في تسريبات معروفة.',
    docs: 'https://haveibeenpwned.com/API/v3#PwnedPasswords',
    provides: 'نطاق k-anonymity: يُرسل أول 5 أحرف من SHA-1 فقط، ويعاد نطاق من البصمات الجزئية مع Add-Padding.',
    limits: 'لا يتطلب مفتاحًا لنطاق Pwned Passwords. عدم الظهور لا يعني الأمان. لا نبحث عن البريد الإلكتروني أو حسابات المستخدمين.',
    key: 'لا',
    reviewed: '2026-12-26',
  },
  {
    name: 'zxcvbn',
    role: 'قياس قوة كلمات المرور محليًا داخل المتصفح.',
    docs: 'https://github.com/dropbox/zxcvbn',
    provides: 'درجة 0-4، تحذير، اقتراحات، وتقديرات زمن التخمين.',
    limits: 'قواميسه الإنجليزية أولًا؛ لا نعتبر دقته على الأنماط العربية مساوية للإنجليزية ونوضح ذلك في الواجهة.',
    key: 'لا',
    reviewed: '2026-12-26',
  },
  {
    name: '@zxing/browser',
    role: 'قراءة رموز QR من الصورة أو الكاميرا داخل المتصفح.',
    docs: 'https://github.com/zxing-js/browser',
    provides: 'decoder لرموز QR من فيديو الكاميرا أو صورة.',
    limits: 'قد تفشل الرموز الضعيفة. الكاميرا تتطلب إذنًا صريحًا ولا تُرسل الصورة للخادم.',
    key: 'لا',
    reviewed: '2026-12-26',
  },
  {
    name: 'exifr',
    role: 'قراءة البيانات الوصفية EXIF للصور في المتصفح.',
    docs: 'https://github.com/MikeKovarik/exifr',
    provides: 'تواريخ الالتقاط، الكاميرا، البرنامج، وإحداثيات GPS.',
    limits: 'البيانات قد تكون محذوفة أو معدّلة. لا نعرض حكمًا على أصالة الصورة.',
    key: 'لا',
    reviewed: '2026-12-26',
  },
  {
    name: 'Supabase',
    role: 'قاعدة بيانات PostgreSQL، المصادقة بالبريد وكلمة المرور، RLS، والمخطط المخزّن في supabase/migrations.',
    docs: 'https://supabase.com/docs',
    provides: 'PostgREST + Auth عبر @supabase/ssr و @supabase/supabase-js.',
    limits: 'سياسات RLS تعزل بيانات كل مستخدم؛ لوحة الإدارة تتطلب دور admin يتحقق منه الخادم وقاعدة البيانات.',
    key: 'نعم — عنوان المشروع والمفاتيح العامة/الخدمية على الخادم',
    reviewed: '2026-12-26',
  },
]

export default function SourcesPage() {
  return (
    <div>
      <PageHeader
        icon={Globe}
        eyebrow="الشفافية"
        title="مصادر البيانات والتقنيات"
        description="قائمة المصادر الخارجية والمكتبات المستخدمة: دورها في حِرْز، ما توفره، حدود استخدامها، هل تحتاج مفتاحًا، وتاريخ آخر مراجعة للتكامل."
      />

      <div className="space-y-4">
        {SOURCES.map((source) => (
          <article key={source.name} className="card-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold" dir="ltr">
                  {source.name}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{source.role}</p>
              </div>
              <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${source.key.startsWith('نعم') ? 'border-verdict-medium/35 bg-verdict-medium/10 text-verdict-medium' : 'border-verdict-safe/35 bg-verdict-safe/10 text-verdict-safe'}`}>
                {source.key}
              </span>
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">ما الذي يوفره</dt>
                <dd className="mt-1 leading-relaxed text-foreground/90">{source.provides}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">حدود الاستخدام</dt>
                <dd className="mt-1 leading-relaxed text-muted-foreground">{source.limits}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">التوثيق وآخر مراجعة</dt>
                <dd className="mt-1 space-y-1">
                  <a href={source.docs} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-primary hover:underline" dir="ltr">
                    {source.docs.replace('https://', '')} <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                  <p className="text-xs text-muted-foreground">{source.reviewed}</p>
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
        لم تُضف أي خدمات خارجية إضافية لمجرد زيادة العدد. كل تكامل موثّق بحدوده، والمفاتيح السرية تُقرأ على الخادم فقط ولا تظهر
        للمتصفح. التواريخ أعلاه تشير إلى آخر مراجعة لهذا التوثيق داخل المشروع، وقد تتغير واجهات المزوّدين بعدها.
      </p>
    </div>
  )
}
