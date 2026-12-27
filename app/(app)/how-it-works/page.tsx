import Link from 'next/link'
import { BadgeCheck, Bot, Database, Gauge, ShieldAlert } from 'lucide-react'
import { PageHeader } from '@/components/page-header'

export const metadata = { title: 'كيف يعمل حِرْز؟' }

const TOOLS = [
  {
    name: 'فحص الملفات',
    how: 'يُقرأ أول 64 كيلوبايت من الملف للتحقق من نوعه الحقيقي من توقيعه الثنائي بدلًا من الاعتماد على الامتداد، ثم تُحسب بصمة SHA-256 وSHA-1 في الخادم، ويُرفع الملف كاملًا إلى Kaspersky OpenTIP عبر /api/v1/scan/file لفحصه. نطلب بعد ذلك تقرير الفحص من /api/v1/getresult/file ونعرض التصنيف والكشف إن وُجدا.',
    limits: 'الحد الأقصى لحجم الملف 4 ميجابايت. التصنيف يعتمد على فحص Kaspersky الآلي، وقد يستغرق تصنيف الملفات الجديدة دقائق فيبقى «قيد الفحص» حتى يكتمل. عدم وجود تهديد معروف لا يعني الأمان المطلق. الملف يُرسل إلى Kaspersky لفحصه ولا نخزّنه نحن.',
  },
  {
    name: 'فحص الروابط',
    how: 'نتحقق من صيغة الرابط ونحلل بنيته محليًا (HTTP، نطاق IP، Punycode، مختصرات، امتدادات مشبوهة، كلمات طمأنة، منافذ غير قياسية)، ثم نستعلم Kaspersky OpenTIP (URL والنطاق/الـIP) وURLhaus عبر الخادم وندمج النتائج.',
    limits: 'لا نفتح الرابط ولا نرسل طلبات إلى نطاق المستخدم (تجنّب SSRF). «لا توجد نتيجة» في URLhaus أو المنطقة الرمادية في Kaspersky تعني «غير معروف» وليست «آمن». قد تظهر صفحة خبيثة بعد انتهاء التحليل أو تختلف بحسب الموقع الجغرافي.',
  },
  {
    name: 'فحص النطاق وعنوان IP',
    how: 'استعلام مباشر عن سمعة النطاق أو الـIP في Kaspersky OpenTIP، مع مؤشرات بنيوية للنطاقات (امتداد،punycode، طول، نطاقات فرعية).',
    limits: 'يعتمد كليًا على توفر بيانات Kaspersky عند إعداد المفتاح. البيانات قد تتأخر عن أحدث التهديدات.',
  },
  {
    name: 'تحليل الرسائل المشبوهة',
    how: 'محرك قواعد محلي عربي/إنجليزي يرصد مؤشرات محددة (طلب رمز تحقق، استعجال، تهديد بإغلاق حساب، طلب مالي، انتحال جهة) ويعطي درجة اشتباه من 100. وعند موافقتك فقط يُرسل نص الرسالة إلى نموذج INTELLECT-4 عبر OpenRouter لتفسير المؤشرات.',
    limits: 'التحليل اللغوي لا يجزم بنية المرسل. رسالة قد تكون آمنة ومع ذلك تحمل مؤشرات، أو العكس. لا تستخدم التحليل كدليل وحيد.',
  },
  {
    name: 'فحص رمز QR',
    how: 'تُقرأ الصورة أو الكاميرا داخل متصفحك عبر مكتبة @zxing/browser، ثم يُعرض المحتوى أولًا. إذا كان رابطًا نمرّره إلى فحص سمعة الروابط دون فتحه تلقائيًا.',
    limits: 'قد تفشل قراءة الرموز التالفة أو منخفضة التباين. لا يفتح حِرْز الرابط المستخرج.',
  },
  {
    name: 'التحقق من المعلومات',
    how: 'يجمع حِرْز أولًا نتائج بحث ويب من مصادر عامة (أخبار Google وويكيبيديا وBing)، ثم يُرسل الادعاء مع تلك النتائج إلى نموذج INTELLECT-4 المجاني عبر OpenRouter (ومع مفاتيح احتياطية عند نفاد الحصة أو رفض المفتاح، ونماذج مجانية احتياطية تلقائية عند ضغط المزوّد: GLM 5.3 ثم Nemotron 3.5 Super VL ثم Flint 1.1) لإعادة تقرير JSON منظم (تصنيف، أدلة مؤيدة ومعارضة، مصادر بتواريخ، ثقة، حدود). عند غياب مفاتيح OpenRouter تُستخدم بوابة Vercel AI Gateway إن توفر رصيدها، وإلا تُعرض رسالة واضحة بدل نتيجة وهمية.',
    limits: 'التصنيف الآلي قابل للخطأ، وقد لا يصل البحث إلى المصدر الأولي. كل تقرير يعرض روابط المصادر لتفتحها بنفسك. لا نصنّف الخبر «كاذبًا» لمجرد عدم العثور عليه — بل «غير مثبت» أو «يحتاج مزيدًا من الأدلة».',
  },
  {
    name: 'فحص بيانات الصور',
    how: 'تقرأ مكتبة exifr البيانات الوصفية (EXIF) داخل متصفحك: تاريخ الالتقاط، الكاميرا، البرنامج، وإحداثيات الموقع إن وُجدت.',
    limits: 'يمكن حذف البيانات الوصفية أو تعديلها بسهولة، لذلك وجودها أو غيابها لا يثبت أصالة الصورة. لا يوجد كاشف Deepfake في هذه النسخة، ولا نعرض نتيجة وهمية عند غياب مزوّد حقيقي.',
  },
  {
    name: 'كلمات المرور والتسريبات',
    how: 'قوة كلمة المرور تُقاس محليًا بـ zxcvbn داخل المتصفح. فحص التسريب يحسب SHA-1 محليًا ويرسل أول 5 أحرف فقط عبر خادمنا إلى واجهة HIBP Range مع Add-Padding، ثم تُطابق البقية في متصفحك. المولّد يستخدم crypto.getRandomValues.',
    limits: 'قوائم zxcvbn تركز على الإنجليزية وقد تقلل من دقة أنماط عربية. عدم ظهور كلمة المرور في Pwned Passwords لا يعني أنها آمنة.',
  },
  {
    name: 'محاكي رسائل التصيد الاحتيالي',
    how: 'جولات تدريبية من 10 رسائل تُختار عشوائيًا من مكتبة تضم 18 رسالة وهمية (9 تصيد و9 سليمة) بحيث تحتوي كل جولة على 5 تصيد و5 سليمة. يحدد المستخدم نوع كل رسالة فيظهر فورًا هل الإجابة صحيحة وسببها وعلاماتها وقاعدة ذهبية، ثم تُحسب النتيجة من 10 وتُحفظ الجولة وأفضل نتيجة في حسابه عند تسجيل الدخول.',
    limits: 'رسائل المحاكاة وأسماؤها ونطاقاتها وهمية للتدريب فقط، ولا تحتوي روابط قابلة للفتح ولا تُغني عن فحص رسائلك الحقيقية عبر أداة تحليل الرسائل. التقييم تعليمي ومبني على إجاباتك.',
  },
  {
    name: 'لعبة حارس البيانات',
    how: 'لعبة أركيد تعمل بالكامل داخل المتصفح: يحرّك اللاعب الدرع بالأسهم أو A/D أو المؤشر أو اللمس، ويلتقط عناصر الأمان المتساقطة ويتجنّب عناصر الخطر. تزداد السرعة مع الوقت، وتضاعف السلسلة المتتالية النقاط حتى ×5، ولدى اللاعب ثلاثة قلوب. تُولَّد المؤثرات الصوتية محليًا عبر Web Audio ويمكن كتمها.',
    limits: 'النقاط تُحسب في المتصفح ولا يوجد تحقق خادمي ولا لوحة صدارة عامة؛ تُحفظ الجولات وأعلى درجة في حساب المستخدم عند تسجيل الدخول. اللعبة تعليمية ترفيهية للأطفال ولا تطلب أي بيانات شخصية.',
  },
]

export default function HowItWorksPage() {
  return (
    <div>
      <PageHeader
        icon={BadgeCheck}
        eyebrow="الشفافية والتوعية"
        title="كيف يعمل حِرْز؟ وحدوده"
        description="حِرْز لا يبيع وهم الحماية المطلقة. هذه الصفحة تشرح مصادر البيانات، طريقة عمل كل أداة، دور الذكاء الاصطناعي، والفرق بين نتيجة مصدر موثوق واستنتاج نموذج لغوي."
      />

      <div className="space-y-7">
        <section className="card-surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Database className="size-5 text-primary" aria-hidden="true" /> مصادر البيانات
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[
              { name: 'Kaspersky OpenTIP', role: 'فحص الملفات المرفوعة كاملةً وسمعة الروابط والنطاقات وعناوين IP (يحتاج مفتاح API).' },
              { name: 'URLhaus (abuse.ch)', role: 'قائمة روابط توزيع البرمجيات الضارة والتصيد (يحتاج Auth-Key).' },
              { name: 'Have I Been Pwned — Pwned Passwords', role: 'فحص تسريب كلمات المرور عبر k-anonymity دون مفتاح.' },
              { name: 'OpenRouter + INTELLECT-4 وبدائل مجانية', role: 'تحليل الرسائل، التفسير، التحقق من المعلومات بالبحث الداخلي المجاني (أخبار Google وويكيبيديا وBing)، والمساعد الذكي (نماذج مجانية تحتاج مفتاح: INTELLECT-4 أولًا ثم GLM 5.3 ثم Nemotron 3.5 Super VL ثم Flint 1.1 عند ضغط المزوّد).' },
              { name: 'Vercel AI Gateway', role: 'مسار بديل لتشغيل نموذج ذكاء اصطناعي عند عدم إعداد مفاتيح OpenRouter (يحتاج رصيدًا).' },
              { name: 'Supabase', role: 'قاعدة بيانات PostgreSQL مع RLS، والمصادقة، وحفظ سجلات المستخدم.' },
            ].map((source) => (
              <div key={source.name} className="rounded-xl border border-border bg-surface-1/50 p-3.5">
                <p className="text-sm font-semibold" dir="ltr">
                  {source.name}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{source.role}</p>
              </div>
            ))}
          </div>
          <Link href="/sources" className="mt-3 inline-block text-sm text-primary hover:underline">
            التفاصيل الكاملة في صفحة مصادر البيانات والتقنيات
          </Link>
        </section>

        <section>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
            <Gauge className="size-5 text-primary" aria-hidden="true" /> كيف تعمل كل أداة وما حدودها
          </h2>
          <div className="mt-3 space-y-3">
            {TOOLS.map((tool) => (
              <details key={tool.name} className="card-surface p-5">
                <summary className="cursor-pointer text-sm font-semibold">{tool.name}</summary>
                <div className="mt-3 space-y-2.5 border-t border-border/70 pt-3 text-sm leading-relaxed">
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">آلية العمل: </span>
                    {tool.how}
                  </p>
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">الحدود: </span>
                    {tool.limits}
                  </p>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className="card-surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Bot className="size-5 text-primary" aria-hidden="true" /> دور الذكاء الاصطناعي والفصل بين المصادر
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <span>
                  <span className="text-foreground">نتيجة مصدر موثوق:</span> تصنيف تأتي به Kaspersky أو URLhaus أو HIBP، وتُعرض باسم
                  المصدر وتاريخ الاستعلام، وتُعامَل الحالات «غير المتاحة» أو «غير المعروفة» كما هي دون تجميل.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-violet" aria-hidden="true" />
                <span>
                  <span className="text-foreground">استنتاج الذكاء الاصطناعي:</span> شرح وتفسير وتصنيف للادعاءات بالاعتماد على بحث
                  ويب. يُوسَم باسم المزوّد والنموذج، ومعه روابط المصادر ودرجة الثقة وحدود التحقق.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-verdict-medium" aria-hidden="true" />
                <span>
                  <span className="text-foreground">قواعد حِرْز المحلية:</span> مؤشرات لغوية وبنيوية محددة ومفتوحة الشرح، تُنفَّذ
                  دون إرسال بياناتك لأي طرف.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-verdict-critical" aria-hidden="true" />
                <span>
                  المساعد الذكي لا يفحص ملفاتك أو روابطك، ولا ينفّذ أوامر على قاعدة البيانات، ولا يطلب كلمات مرور أو رموز تحقق.
                  إذا لم يتوفر مزوّد الذكاء الاصطناعي نعرض رسالة واضحة ولا نخترع إجابة.
                </span>
              </li>
            </ul>
          </div>

          <div className="card-surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <ShieldAlert className="size-5 text-primary" aria-hidden="true" /> ما لا يدّعيه حِرْز
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-muted-foreground">
              <li>لا يمنع جميع الاختراقات ولا يضمن سلامة جهازك أو حساباتك بنسبة 100٪.</li>
              <li>لا يكشف كل التهديدات؛ فالملف غير المصنّف أو قيد الفحص ليس شهادة براءة.</li>
              <li>لا يستطيع تحديد حقيقة كل خبر أو صورة؛ يحقق ويقدّم أدلة ويطلب منك فتح المصادر.</li>
              <li>لا يقرأ استخدام تطبيقات هاتفك الأخرى دون صلاحيات نظام مخصصة؛ الرفاه الرقمي يعتمد على إدخالاتك.</li>
              <li>لا يقدّم تشخيصًا طبيًا أو نفسيًا.</li>
            </ul>
            <div className="mt-4 rounded-xl border border-border bg-surface-1/50 p-3.5 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">سياسة حفظ البيانات</p>
              <p className="mt-1">
                تُرفع الملفات المفحوصة إلى Kaspersky OpenTIP لفحصها ولا نخزّنها نحن، ولا نخزّن محتوى الرسائل كاملًا ولا كلمات المرور أو بصماتها. تُحفظ نتائج الفحوصات والتقارير
                لحسابك فقط عند تسجيل الدخول، ويمكنك حذف معظمها من صفحة التقارير. التفاصيل في{' '}
                <Link href="/privacy-policy" className="text-primary hover:underline">
                  سياسة الخصوصية
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
