# بنية النظام

## نظرة عامة

```
المتصفح (RTL, React 19, Tailwind v4)
   │
   ├─ Server Components: قراءة البيانات عبر @supabase/ssr (anon key + كوكيز المستخدم → RLS)
   ├─ Client Components: النماذج، الأدوات التفاعلية، المخططات (Recharts)، QR (zxing)، EXIF (exifr)، zxcvbn
   │
   ▼
Next.js 16 App Router (Vercel)
   ├─ proxy.ts → lib/supabase/proxy.ts (تحديث الجلسة + حماية /admin /reports /settings)
   ├─ Route Handlers /api/* (Zod + rate limiting + تكاملات خارجية على الخادم فقط)
   │     ├─ /api/scan/file       → sniff التوقيع (64KB) + SHA-256/SHA-1 + رفع الملف كاملًا (≤4MB) إلى Kaspersky OpenTIP
   │     ├─ /api/scan/url        → Kaspersky url+domain + URLhaus + heuristics
   │     ├─ /api/scan/domain|ip  → Kaspersky domain/ip
   │     ├─ /api/analyze/message → قواعد عربية + تفسير AI اختياري بموافقة
   │     ├─ /api/fact-check      → INTELLECT-4 المجاني (OpenRouter، بدون بحث مدفوع) + بحث داخلي مجاني → JSON منظم
   │     ├─ /api/ai/chat         → المساعد الذكي
   │     ├─ /api/passwords/range → HIBP k-anonymity proxy
   │     ├─ /api/report-threat   → إدراج بلاغ عبر جلسة المستخدم (RLS)
   │     └─ /api/auth/signup     → Admin API (تأكيد بريد) بعد Zod + حد معدل
   └─ Server Actions: لا توجد (كل الكتابات عبر RLS من العميل أو Route Handlers)
   │
   ▼
Supabase: PostgreSQL + Auth + RLS + دوال security definer
```

## طبقات الكود

| المسار | المسؤولية |
|---|---|
| `app/(app)/layout.tsx` + `components/app-shell.tsx` | الهيكل العام: Sidebar (RTL)، Header مع بحث سريع Ctrl+K وإشعارات، Bottom nav للهاتف |
| `app/(app)/<section>/page.tsx` | صفحات Server تقرأ البيانات وتحوّلها لمكوّنات عرض |
| `components/<domain>/*.tsx` | مكوّنات عميل لكل خدمة (Scanner، Analyzer، Quiz، Dashboard…) |
| `lib/services/*.ts` | تكاملات خارجية خالصة (Kaspersky، URLhaus، AI) ومنطق الفحص (heuristics، sniff) |
| `lib/supabase/{client,server,admin,proxy}.ts` | عملاء Supabase (متصفح/خادم/خدمي/جلسة) |
| `lib/assessments.ts`, `lib/incidents.ts`, `lib/nav.ts`, `lib/academy.ts`, `lib/phishing-sim.ts` | محتوى ومنطق مجالي (منه 18 رسالة تدريبية للتصيد: 9 تصيد و9 سليمة، وكل جولة تسحب 5+5 عشوائيًا وتقيّم الإجابات) |
| `components/phishing/*`, `components/games/*` | محاكي التصيد (بطاقة الرسالة، التصحيح الفوري، مراجعة الرسائل) ولعبة حارس البيانات (حلقة `requestAnimationFrame` مع `refs` وتحويلات CSS، بلا مكتبة رسم خارجية) ولوحة الصدارة العامة (`game-leaderboard.tsx`: منصة تتويج لأفضل ثلاثة + بقية الترتيب + تمييز صف اللاعب الحالي) |
| `hooks/use-scan.ts` | إدارة حالة الفحص + الحفظ في `scan_history` |
| `supabase/migrations/0001_hirz_core.sql` + `0002_harden_profile_privileges.sql` + `0003_phishing_sim_and_game_scores.sql` + `0004_game_leaderboard.sql` | المخطط + RLS + الدوال + الصلاحيات وتشديدها + جدولا المحاكي واللعبة + دالة لوحة الصدارة العامة |
| `scripts/seed.mjs` | بذر الأكاديمية والنصائح والإعدادات عبر REST بمفتاح الخدمة |

## قرارات معمارية

1. **الواجهة RTL أولًا**: `<html lang="ar" dir="rtl">`، استخدام خصائص منطقية (`ms-`, `pe-`, `start`/`end`) وتعكس Recharts تلقائيًا.
2. **الفصل بين المصادر**: كل تقرير فحص يحمل `sources[]` بأسماء المصادر وحالتها (`ok/not_found/not_configured/error`)؛ لا تُدمج «غير مهيأ» مع «سليم».
3. **لا تخزين للأصول الحساسة**: الملفات تُرفع إلى Kaspersky OpenTIP للفحص ولا تُحفظ على خوادمنا، نص الرسالة لا يُحفظ كاملًا، كلمات المرور لا تصل للخادم.
4. **بيانات حقيقية فقط**: كل إحصاءات workspace و admin من استعلامات `count`/تجميع فعلية.
5. **تدفّق ضيف → مسجل**: الأدوات تعمل للزائر، والحفظ يتم عبر عميل المتصفح بعد `auth.getUser()`؛ RLS يمنع كتابة `user_id` مخالف.
6. **AI اختياري ولا يخترع**: `lib/services/ai.ts` يجرّب OpenRouter ثم Gateway ثم يعيد خطأً واضحًا تُعرض ترجمته للمستخدم.
7. **Rate limiting**: حدّ ثابت النافذة داخل ذاكرة العملية لكل مسار/عنوان IP (`lib/rate-limit.ts`) كخط دفاع أول؛ حدود Supabase Auth وHIBP تبقى فعالة.
8. **المحاكي واللعبة يعملان في المتصفح**: رسائل المحاكي ثابتة في `lib/phishing-sim.ts` (بلا أي طلب شبكة أثناء الجولة)، واللعبة تدار بحلقة رسم واحدة؛ عند نهاية الجولة فقط تُدرج النتيجة في `phishing_sim_runs` أو `game_scores` عبر RLS بعد `auth.getUser()`، ولذلك تعملان للزائر دون حفظ ويعملان للمسجّل مع حفظ كامل.

## تدفق فحص الرابط (مثال)

1. `components/scan/url-scanner.tsx` → `POST /api/scan/url` بـ`{url}`.
2. `runUrlScan` → `parseHttpUrl` (Zod/URL) → `analyzeUrlHeuristics` + `analyzeDomainHeuristics`.
3. بالتوازي: `kasperskyLookup('url')`, `kasperskyLookup('domain'|'ip')`, `urlhausLookup`.
4. الدمج في `verdict/severity/reasons/recommendations/meta`.
5. العميل يعرض `ScanResult`، ثم `saveScan` يدرج السجل إن كان المستخدم مسجلًا.
6. السجل يظهر في `/workspace` (آخر 6) و`/reports` (بحث/تصفية/حذف).
