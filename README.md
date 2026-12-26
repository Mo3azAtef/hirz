# حِرْز | HIRZ

منصة عربية متكاملة للأمن السيبراني والمواطنة الرقمية والتحقق من المعلومات، مبنية على Next.js 16 (App Router) وSupabase، بواجهة RTL كاملة وهوية بصرية مستخرجة من شعار حِرْز.

المستخدم يدخل مباشرة إلى `/workspace` (لا توجد صفحة هبوط تسويقية). الأدوات العامة متاحة للزائر، وتسجيل الدخول يحفظ السجلات والتقارير وتقدم الأكاديمية والرفاه الرقمي.

## أقسام المنصة

| القسم | المسار | أهم الوظائف |
|---|---|---|
| مساحة العمل | `/workspace` | بحث سريع (Ctrl+K)، إحصاءات حقيقية، أحدث الفحوصات، كل الخدمات |
| مركز الفحص السيبراني | `/scan` | فحص ملفات (`/scan/file`) برفع كامل حتى 4 ميجابايت إلى Kaspersky OpenTIP، روابط (`/scan/url`)، رسائل (`/scan/message`)، QR (`/scan/qr`)، نطاق/IP (`/scan/domain`) |
| الحسابات والخصوصية | `/accounts`، `/privacy`، `/assessment` | قوة كلمة المرور (zxcvbn)، فحص التسريب (HIBP)، مولّد آمن، فاحص خصوصية، بصمة رقمية، مساعد بيانات، فاحص أمان شخصي |
| التحقق من المعلومات | `/fact-check` | ادعاء نصي، رابط خبر، بيانات EXIF للصور، تقرير تصنيف مع مصادر |
| المساعد الذكي | `/assistant` | محادثة بالعربية عبر Qwen (OpenRouter أو AI Gateway) |
| الأكاديمية | `/academy` | 6 مسارات، 24 درسًا، اختبارات، تقدم، شارات |
| الرفاه الرقمي | `/wellbeing` | متتبع استخدام، مؤقت تركيز، تحديات، تحليل عادات |
| الحوادث والإبلاغ | `/incident`، `/report` | 9 أنواع حوادث بخطط استجابة، نموذج بلاغ عن تهديد |
| التقارير | `/reports` | سجل موحّد (فحوصات، تحقق، بلاغات، أكاديمية، رفاه، تقييمات، حوادث) مع بحث وحذف وطباعة PDF |
| الإعدادات | `/settings` | الملف الشخصي، ما يُحفظ عنك، روابط الخصوصية |
| لوحة الإدارة | `/admin` | إحصاءات حقيقية، مستخدمون، بلاغات، أكاديمية، محتوى وتنبيهات، سجل تدقيق |
| الشفافية | `/how-it-works`، `/sources`، `/privacy-policy` | مصادر البيانات، حدود كل أداة، دور AI، سياسة الخصوصية |

## التشغيل المحلي

```bash
pnpm install
# انسخ متغيرات البيئة إلى .env.local أو .env.development.local
cp .env.example .env.local
pnpm dev    # http://localhost:3000
pnpm build  # بناء الإنتاج
```

### متغيرات البيئة

| المتغير | الغرض | إلزامي؟ |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | عنوان مشروع Supabase | نعم (متوفر تلقائيًا عبر تكامل v0) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (أو `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | المفتاح العام للمتصفح وSSR | نعم |
| `SUPABASE_SERVICE_ROLE_KEY` | إنشاء الحسابات وتأكيد البريد عبر Admin API + البذر | نعم لتسجيل الحساب والبذر |
| `KASPERSKY_API_KEY` | OpenTIP: رفع الملفات كاملةً للفحص (حتى 4MB) وسمعة الروابط/النطاقات/IP | اختياري — بدونه تظهر المصادر «غير مهيأة» |
| `KASPERSKY_API_KEY_2` | مفتاح احتياطي لـOpenTIP عند رفض المفتاح أو تجاوز الحصة | اختياري |
| `URLHAUS_AUTH_KEY` | URLhaus API | اختياري |
| `URLHAUS_AUTH_KEY_2` | مفتاح URLhaus احتياطي | اختياري |
| `OPENROUTER_API_KEY_3` | Qwen عبر OpenRouter (بدون بحث مدفوع) | اختياري — بدونه تُجرَّب المفاتيح الأقدم ثم AI Gateway ثم رسالة واضحة |
| `OPENROUTER_API_KEY_2` / `OPENROUTER_API_KEY` | مفاتيح OpenRouter احتياطية تُجرَّب بالترتيب عند نفاد الحصة | اختياري |
| `OPENROUTER_MODEL` / `OPENROUTER_MODEL_2` | معرّف نموذج Qwen على OpenRouter | اختياري |
| `AI_GATEWAY_MODEL` | نموذج Gateway البديل | اختياري |
| `NEXT_PUBLIC_APP_URL` | عنوان التطبيق العام | اختياري |

> فحص الملفات يرفع الملف كاملًا إلى Kaspersky OpenTIP (بحد أقصى 4 ميجابايت ليبقى ضمن حد جسم الطلب في Vercel) ولا يخزّنه حِرْز على خوادمه.

> المفاتيح السرية تُقرأ على الخادم فقط. لا توجد مفاتيح في الواجهة أو المستودع.

## قاعدة البيانات

- المخطط الكامل في `supabase/migrations/0001_hirz_core.sql` (17 جدولًا + دالتا إدارة + trigger إنشاء الحساب + سياسات RLS + صلاحيات).
- تشديد الصلاحيات في `supabase/migrations/0002_harden_profile_privileges.sql`: صلاحيات أعمدة تمنع المستخدم من تعديل دوره/حالته، وتقييد تنفيذ الدوال، وجعل ترقية أول حساب `admin` فقط لقاعدة جديدة بلا أي ملفات شخصية.
- بعد ضبط المخطط شغّل البذر (المسارات، الدروس، 48 سؤالًا، النصائح، الإعدادات):

```bash
set -a; . ./.env.development.local; set +a
node scripts/seed.mjs
```

البذر ثابت (idempotent) ويمكن تشغيله أكثر من مرة.

## الحسابات والصلاحيات

- التسجيل عبر `/api/auth/signup`: يتحقق من المدخلات بـ Zod، يحدّ الطلبات، ينشئ المستخدم عبر Admin API بتأكيد بريد مباشر، ثم يسجّل الدخول من المتصفح.
- أول حساب يُنشأ في قاعدة جديدة بلا أي ملفات شخصية يصبح `admin` عبر تريغر `handle_new_user`؛ بقية الحسابات `user`. لا يستطيع المستخدم ترقية نفسه لأن صلاحيات الأعمدة تمنح تعديل `display_name` فقط (Migration 0002).
- لوحة `/admin` محمية في ثلاثة مستويات: بروكسي الجلسة، تحقق الخادم (`requireAdmin`)، وسياسات RLS + دوال RPC تتحقق من `is_admin()`.
- تغيير الأدوار وإيقاف الحسابات يتم عبر `admin_update_user_role` و`admin_set_user_status` وتُسجَّل في `admin_audit_logs`.

## الاختبارات

- `docs/testing.md` يوثّق خطة الاختبار والنتائج الفعلية (فحص أنواع، RLS بين مستخدمين، RPC غير مصرح، واجهات، متصفح).
- `pnpm exec tsc --noEmit` للتحقق من الأنواع.

## النشر

المشروع جاهز للنشر على Vercel: أضف متغيرات البيئة في إعدادات المشروع ثم انشر. لا يحتاج خادمًا دائمًا؛ كل التكاملات الخارجية عبر Route Handlers.

- النسخة المنشورة: <https://hirz-nu.vercel.app>
- المستودع مفتوح المصدر على GitHub: <https://github.com/Mo3azAtef/hirz> برخصة MIT — راجع [LICENSE](LICENSE).

## التوثيق

- `docs/architecture.md` — البنية والمكونات.
- `docs/database-schema.md` — الجداول والعلاقات وRLS.
- `docs/api-integrations.md` — التكاملات وواجهات API الداخلية والخارجية.
- `docs/security.md` — الأمن والخصوصية والمفاتيح والصلاحيات.
- `docs/privacy-policy.md`، `docs/ai-disclosure.md`، `docs/third-party-licenses.md`، `docs/testing.md`، `docs/submission-checklist.md`، `docs/video-script.md`، `docs/features-report.md`.
