# المكتبات والتراخيص والمصادر الخارجية

> ملاحظة: الإصدارات مأخوذة من `package.json`؛ التراخيص بحسب حزم npm المنشورة. يُنصح بمراجعة `pnpm licenses list` قبل التقديم النهائي للتأكد من عدم تغيّر ترخيص أي حزمة.

## مكتبات الواجهة والتنفيذ

| الحزمة | الإصدار | الترخيص | الدور |
|---|---|---|---|
| next | 16.4.6 | MIT | إطار App Router + Route Handlers |
| react / react-dom | 19 | MIT | واجهة المستخدم |
| typescript | 5.7.3 | Apache-2.0 | الأنواع |
| tailwindcss / @tailwindcss/postcss | 4.3.x | MIT | التنسيق |
| tw-animate-css | 1.4.x | MIT | حركات CSS |
| shadcn (CLI) + @base-ui/react | 4.x / 1.5.x | MIT | مكوّنات الواجهة الأساسية |
| lucide-react | 1.x | ISC | الأيقونات |
| framer-motion | 15.x | MIT | الحركات الهادئة |
| recharts | 3.11.x | MIT | مخططات الرفاه والإدارة |
| react-hook-form + @hookform/resolvers | 7.x | MIT | النماذج (متاحة للمكوّنات) |
| zod | 4.6.x | MIT | التحقق من المدخلات |
| sonner | 2.0.x | MIT | الإشعارات |
| class-variance-authority / clsx / tailwind-merge | — | MIT / MIT / MIT | أدوات الفئات |
| @supabase/supabase-js / @supabase/ssr | 2.121 / 0.12.7 | MIT | قاعدة البيانات والمصادقة |
| ai (AI SDK) | 7.1.x | Apache-2.0 | استدعاء النموذج عبر Vercel AI Gateway (المسار البديل) |
| zxcvbn + @types/zxcvbn | 4.4.2 | MIT | قوة كلمات المرور (محلي) |
| @zxing/browser | 0.2.x | Apache-2.0 | قراءة QR (محلي) |
| exifr | 7.1.x | MIT | بيانات EXIF (محلي) |
| @vercel/analytics | 1.6.1 | MIT | إحصاءات الزيارات في الإنتاج |
| @vercel/analytics/next | — | MIT | تكامل Next |

## مصادر البيانات الخارجية

| المصدر | الترخيص/الشروط | الاستخدام | حدود |
|---|---|---|---|
| Kaspersky OpenTIP API | استخدام وفق شروط Kaspersky؛ يتطلب مفتاح API | رفع الملفات كاملةً للفحص (حتى 4MB) وسمعة الروابط والنطاقات وعناوين IP | الفحص سحابي آلي بلا تحليل ديناميكي محلي؛ حدود حصص حسب الاشتراك؛ تصنيف الملفات الجديدة قد يتأخر |
| URLhaus (abuse.ch) | استخدام وفق شروط abuse.ch؛ يتطلب Auth-Key | مطابقة روابط التهديدات | تغطية محدودة للروابط النشطة المعروفة |
| OpenRouter | شروط OpenRouter | INTELLECT-4 من Prime Intellect (نموذج مجاني) عبر Chat Completions دون أدوات بحث مدفوعة | الحصة المجانية محدودة يوميًا؛ قد يرفض المزوّد الطلب عند الازدحام |
| Vercel AI Gateway | شروط Vercel | بديل عند غياب مفاتيح OpenRouter | يتطلب رصيدًا/تحقق حساب |
| Have I Been Pwned (Pwned Passwords) | استخدام مجاني وفق شروط HIBP؛ لا مفتاح لنطاق Range | فحص تسريب كلمات المرور | لا يشمل بحث البريد؛ القاعدة غير شاملة |
| Supabase | شروط Supabase (Postgres + Auth) | البيانات والمصادقة | حسب خطة المشروع |
| Vercel | شروط Vercel | الاستضافة | حسب الخطة |

## خطوط

- **IBM Plex Sans Arabic** — خطوط Google Fonts، بترخيص SIL Open Font License 1.1.
- **Inter** — خط Google Fonts، بترخيص SIL Open Font License 1.1.

## أصول الهوية

- شعارات حِرْز في `public/brand/` مشتقة من الشعار المرفق من صاحب المشروع، وتُستخدم النسخ الثلاث (الملونة/البيضاء/السوداء) دون تشويه مع الحفاظ على النسب.

## مبادئ

لم تُضف مكتبات أو خدمات أخرى لمجرد زيادة العدد. أي إضافة مستقبلية يجب أن توثّق هنا مع دورها وترخيصها وحدودها.
