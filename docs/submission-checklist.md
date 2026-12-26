# قائمة تجهيز المشروع للتقديم

## الكود والتشغيل

- [x] المستودع/المشروع يحتوي الكود الكامل (Next.js 16 + TypeScript + Tailwind v4).
- [x] `pnpm install && pnpm dev` يعمل، و`pnpm exec tsc --noEmit` نظيف.
- [x] `.env.example` يحوي كل أسماء المتغيرات دون قيم.
- [x] المفاتيح السرية في Environment Variables فقط (غير موجودة في الكود أو المستودع).
- [x] `README.md` يشرح الفكرة والتشغيل والمتغيرات والبذر.

## قاعدة البيانات

- [x] `supabase/migrations/0001_hirz_core.sql` و`0002_harden_profile_privileges.sql` مطبّقان على المشروع المتصل.
- [x] RLS مفعّل على كل الجداول ومُختبر بين حسابين، وصلاحيات الأعمدة تمنع المستخدم من تغيير دوره أو حالته.
- [x] دوال الإدارة `admin_*` و`is_admin()` وtrigger التسجيل تعمل وتُسجّل التدقيق.
- [x] `scripts/seed.mjs` بذر 6 مسارات، 24 درسًا، 48 سؤالًا، 8 نصائح، إعدادات (ثابت التكرار).

## الميزات

- [x] مساحة عمل `/workspace` بدون صفحة هبوط تسويقية، بحث Ctrl+K، إحصاءات حقيقية.
- [x] مركز الفحص: ملفات (SHA-256 + sniff + رفع كامل إلى Kaspersky OpenTIP حتى 4MB)، روابط (Kaspersky + URLhaus + مؤشرات)، رسائل، QR (صورة/كاميرا)، نطاق/IP.
- [x] الحسابات: zxcvbn، HIBP k-anonymity، مولّد Web Crypto، إرشادات تأمين.
- [x] الخصوصية: فاحص خصوصية، بصمة رقمية تفاعلية، مساعد بيانات، أدلة.
- [x] فاحص الأمان الشخصي (10 محاور) مع خطة تحسين.
- [x] التحقق من المعلومات: ادعاء/رابط/صورة مع تقرير مصنّف ومصادر وحدود.
- [x] المساعد الذكي بواجهة محادثة.
- [x] الأكاديمية: مسارات، دروس، اختبارات، تقدم، شارات.
- [x] الرفاه الرقمي: متتبع، مؤقت، تحديات، تحليل عادات.
- [x] الاستجابة للحوادث (9 أنواع) والإبلاغ عن التهديدات.
- [x] التقارير: سجل موحّد، بحث، فلاتر، حذف، طباعة PDF.
- [x] الإعدادات + صفحات الشفافية (`/how-it-works`، `/sources`، `/privacy-policy`).
- [x] لوحة الإدارة: إحصاءات، مستخدمون، بلاغات، أكاديمية، محتوى وتنبيهات، تدقيق.

## التكاملات

- [x] Supabase متصل ويعمل.
- [x] HIBP يعمل دون مفتاح.
- [x] Kaspersky OpenTIP — `KASPERSKY_API_KEY` مع `KASPERSKY_API_KEY_2` احتياطي (رفع الملفات كاملةً للفحص + الاستعلامات).
- [x] URLhaus — `URLHAUS_AUTH_KEY` مع `URLHAUS_AUTH_KEY_2` احتياطي.
- [x] OpenRouter/Qwen — `OPENROUTER_API_KEY_3` مع `OPENROUTER_API_KEY_2` و`OPENROUTER_API_KEY` احتياطيين، والنموذج `OPENROUTER_MODEL=qwen/qwen3-32b` (النسخة المجانية أُلغيت وتُحوَّل تلقائيًا) بدون أدوات بحث مدفوعة.
- [ ] Vercel AI Gateway — متصل لكنه يعيد `customer_verification_required` لغياب الرصيد (بديل فقط عند غياب كل مفاتيح OpenRouter).

## قبل النشر النهائي

- [x] إضافة المفاتيح أعلاه في Vercel → Settings → Environment Variables (مضافة في بيئة المشروع).
- [ ] التحقق من `NEXT_PUBLIC_APP_URL` (يُستخدم في ترويسة OpenRouter).
- [ ] إنشاء حساب المدير الرسمي أولًا (أول حساب يصبح admin) وتوثيق بريده.
- [ ] اختياري: مراجعة CSP (حاليًا الترويسات الأساسية فقط).
- [ ] اختياري: إضافة تنظيف دوري للسجلات القديمة (مهمة مجدولة).
- [ ] مراجعة `pnpm licenses list` قبل التسليم.

## المحتوى

- [x] محتوى عربي حقيقي بلا نصوص Lorem Ipsum.
- [x] لا ادعاءات حماية مطلقة؛ حدود كل أداة موثقة في `/how-it-works` و`/sources`.
- [x] الإفصاح عن AI في `docs/ai-disclosure.md` وواجهة التحقق والمساعد.
- [x] الشعارات الثلاث مستخدمة وفق قواعد الهوية (أبيض على الداكن، الأيقونة في التطبيقات).

## التوثيق

- [x] `README.md` و`docs/` (architecture, database-schema, api-integrations, security, privacy-policy, ai-disclosure, third-party-licenses, testing, submission-checklist, video-script, features-report).
