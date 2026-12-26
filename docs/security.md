# الأمن والخصوصية

## إدارة الأسرار

- المفاتيح (`KASPERSKY_API_KEY`/`KASPERSKY_API_KEY_2`، `URLHAUS_AUTH_KEY`/`URLHAUS_AUTH_KEY_2`، `OPENROUTER_API_KEY_3`/`OPENROUTER_API_KEY_2`/`OPENROUTER_API_KEY`، `SUPABASE_SERVICE_ROLE_KEY`) تُقرأ داخل Route Handlers / سكربت البذر فقط، ولا تُصدَّر لأي مكوّن عميل ولا تدخل ملفات `NEXT_PUBLIC_*`.
- لا توجد قيم سرية مكتوبة في الكود أو README أو المستودع؛ `.env.example` يحوي أسماء المتغيرات فقط.
- الأخطاء تُسجَّل بمعرّفات مختصرة (مثل `error.code`) دون كشف الرسالة الخام التي قد تحتوي تفاصيل مزوّد.

## المصادقة والجلسات

- تسجيل الدخول عبر `signInWithPassword` (Supabase Auth) مع رسائل خطأ عربية غير كاشفة (لا نفرّق بين بريد غير موجود وكلمة مرور خاطئة).
- إنشاء الحساب عبر `/api/auth/signup`: Zod (اسم 2-60، بريد صالح، كلمة مرور 8-128) + حد معدل 5/15د، ثم Admin API `createUser({ email_confirm: true })`، ثم تسجيل دخول من المتصفح. سبب استخدام Admin API هو أن مزوّد البريد الافتراضي في Supabase محدود ولا يصل للمستخدمين؛ القرار موثق هنا.
- الكوكيز: `secure` في الإنتاج، وتُجدَّد الجلسة في `proxy.ts` قبل قراءة الصفحات. Proxy يحمي `/admin` و`/reports` و`/settings` ويعيد التوجيه لصفحة الدخول.
- الحماية الفعلية للبيانات ليست في إخفاء الروابط بل في RLS: حتى مع طلب API مباشر بمفتاح المستخدم لا تعود إلا صفوفه.

## التصريح (Authorization)

| العملية | التحقق |
|---|---|
| قراءة/كتابة سجلات المستخدم | سياسات RLS `auth.uid() = user_id` |
| تعديل الملف الشخصي | صلاحيات الأعمدة تسمح بتعديل `display_name` فقط؛ لا يستطيع المستخدم تغيير `role` أو `status` (Migration 0002) |
| بلاغ زائر | RLS يسمح بـ INSERT فقط وبشرط `user_id is null` (لا SELECT للزائر) |
| لوحة الإدارة | `requireAdmin()` في layout + `is_admin()` داخل كل سياسة/DEFINER |
| تغيير الأدوار/الحالة | RPC `admin_*` مع `is_admin()` + منع العمليات على النفس + سجل تدقيق |
| إدارة المحتوى (أكاديمية/نصائح/إعدادات/إشعارات) | سياسات INSERT/UPDATE/DELETE للمدير فقط |
| التقييمات والأكاديمية | فحص/تقدم المستخدم مقيّد بـ`auth.uid()` و`unique(user_id, lesson_id)` |

اختُبر عمليًا: مستخدم عادي ← قراءة صفوف غيره ممتنعة (RLS)، إدراج باسم مستخدم آخر ← 403، تعديل دوره إلى `admin` في `profiles` ← مرفوض بصلاحيات الأعمدة، استدعاء RPC إداري ← `42501`، قراءة سجل التدقيق ← `[]`.

## حماية نقاط API

- **Zod** لكل جسم طلب وحدود طول صريحة.
- **Rate limiting** لكل IP (ذاكرة العملية) + حدود المزوّد (HIBP 429، Supabase Auth).
- **File scanning**: حد 4MB (يبقى ضمن حد جسم الطلب في Vercel)، قراءة أول 64KB لكشف التوقيع محليًا، حساب SHA-256/SHA-1 في الذاكرة، رفع الملف كاملًا إلى Kaspersky OpenTIP عبر `scan/file` ثم `getresult/file`، لا حفظ ولا كتابة على القرص، واسم ملف منظّف للعرض فقط.
- **SSRF**: لا نفتح رابط المستخدم ولا نطلب نطاقه؛ الاستعلامات تذهب فقط إلى نقاط نهاية Kaspersky/URLhaus الثابتة، والرابط يُرمّز عبر `URLSearchParams`.
- **XSS**: لا يُستخدم `dangerouslySetInnerHTML`؛ محتوى الدروس وردود AI يمرّان عبر `RichText` الذي يبني عناصر React ويسمح بروابط http/https فقط مع `rel="noopener noreferrer nofollow"`.
- **روابط مشبوهة غير قابلة للنقر**: تُعرض وسوم الروابط المستخرجة من الرسائل كنص فقط.
- **CSRF**: لا نستخدم كوكيز جلسة مخصصة للكتابة؛ عمليات الكتابة تمر عبر Supabase SDK بجلسة الحامل (Bearer) أو RLS، وطلب `POST /api/report-threat` لا يستفيد من حالة GET.
- **حدود البريد/الإدخال**: أطوال النصوص محدودة في الواجهة والخادم وقاعدة البيانات.

## الخصوصية بالتصميم (Data Minimization)

- لا تُرسل كلمة المرور للخادم: zxcvbn، التوليد (`crypto.getRandomValues`)، SHA-1 للتسريب كلها في المتصفح؛ الخادم يرى بادئة 5 أحرف فقط.
- لا يُحفظ الملف المفحوص على خوادمنا (يُرسل كاملًا إلى Kaspersky OpenTIP لفحصه فقط)، ولا تُحفظ صورة QR ولا ملف EXIF.
- نص الرسالة لا يُحفظ كاملًا؛ `scan_history.summary` يحوي المقتطف (140 حرفًا) والمؤشرات.
- المحادثة مع المساعد في ذاكرة المتصفح فقط.
- `security_assessments` تحفظ الإجابات بأسماء مجالات وخيارات دون أي بيانات دخول حقيقية.
- حذف المستخدم متاح مباشرة لمعظم السجلات من `/reports`.

## ترويسات الاستجابة (`next.config.mjs`)

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Strict-Transport-Security: max-age=63072000`
- `X-Frame-Options: SAMEORIGIN`
- `Permissions-Policy: camera=(self), microphone=(), geolocation=()`

## إمكانية الوصول

- RTL كامل، تسميات `label` لكل حقل، `aria-live` للنتائج، حالات خطأ تحمل `role="alert"`، تركيز واضح (`:focus-visible`)، احترام `prefers-reduced-motion`، حالات لا تعتمد على اللون وحده (أيقونة + نص للخطورة والتصنيفات)، أهداف لمس ≥ 40px، وتنقل بلوحة المفاتيح في البحث السريع (Ctrl+K، الأسهم، Enter، Esc).
