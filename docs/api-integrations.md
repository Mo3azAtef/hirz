# التكاملات الخارجية وواجهات API

## 1) واجهات المنصة الداخلية (Route Handlers)

جميعها `runtime = 'nodejs'`، تتحقق من المدخلات بـZod، وتطبّق حدًّا معدلًا في الذاكرة لكل IP (`lib/rate-limit.ts`). الأخطاء تُعاد برسائل عربية مفهومة دون كشف تفاصيل تقنية أو مفاتيح.

| المسار | الطريقة | المدخل | المخرج |
|---|---|---|---|
| `/api/scan/file` | POST (multipart) | `file` ≤ 20MB | `{ report }` — SHA-256/SHA-1، النوع الحقيقي، ونتيجة Kaspersky hash، وتوصيات |
| `/api/scan/url` | POST | `{ url }` | `{ report }` — Kaspersky URL+domain/ip، URLhaus، مؤشرات بنيوية |
| `/api/scan/domain` | POST | `{ value, kind: 'domain'|'ip' }` | `{ report }` |
| `/api/scan/ip` | POST | `{ ip }` | `{ report }` (اختصار لـdomain kind=ip) |
| `/api/analyze/message` | POST | `{ text, explain }` | `{ analysis, ai }` — قواعد محلية دائمًا + تفسير AI عند `explain=true` |
| `/api/fact-check` | POST | `{ input, mode: 'text'|'link' }` | `{ aiAvailable, report?, linkReport?, message? }` |
| `/api/ai/chat` | POST | `{ messages: [{role,content}] ≤14 }` | `{ ok, reply, provider, model, sources }` أو 503 برسالة واضحة |
| `/api/passwords/range?prefix=` | GET | 5 أحرف hex | نص HIBP (بصمات جزئية:count) — 400 لبادئة غير صالحة |
| `/api/report-threat` | POST | `{ reportType, target, details?, isAnonymous? }` | `{ ok, message }` — يُدرج عبر جلسة المستخدم |
| `/api/auth/signup` | POST | `{ displayName, email, password }` | `201 { ok, userId }` — Admin API `createUser({ email_confirm: true })` |

حدود معدلة: فحص ملف 15/10د، روابط ونطاقات 30/10د، رسائل 20/10د، تحقق 8/10د، محادثة 15/5د، بلاغات 10/10د، تسجيل 5/15د.

## 2) Kaspersky OpenTIP

- Base: `https://opentip.kaspersky.com/api/v1`
- Header: `x-api-key: $KASPERSKY_API_KEY`
- الاستعلامات المستخدمة:
  - `GET /search/hash?request={SHA256}` (لا نرسل الملف؛ لا نستخدم `POST /scan/file` لأنه Sandbox)
  - `GET /search/url?request={URL}` (الرابط مُرمّز عبر `URLSearchParams`)
  - `GET /search/domain?request={DOMAIN}`
  - `GET /search/ip?request={IP}`
- قراءة دفاعية للاستجابة: `Zone` (Red/Orange/Yellow/Green/Grey) → `malicious/suspicious/possibly_suspicious/clean/unknown`، مع `Category` و`FileDetections` و`Statistics` عند وجودها.
- الحالات: 404 → `not_found` («لا توجد بيانات» لا «سليم»)، 401/403 → خطأ توثيق، 429 → تجاوز الحد، مهلة 15 ثانية → خطأ اتصال.
- إن لم يوجد المفتاح: `status=not_configured` وتظهر للمستخدم بوضوح.

## 3) URLhaus (abuse.ch)

- `POST https://urlhaus-api.abuse.ch/v1/url/`، Header `Auth-Key: $URLHAUS_AUTH_KEY`، Body `application/x-www-form-urlencoded` → `url={URL}`.
- `query_status: ok` → تصنيف `threat` (malware_download/phishing/…) إلى critical + تفاصيل (حالة الرابط، الوسوم، تاريخ الإضافة).
- `no_results` → `not_found` مع التنبيه: عدم الإدراج لا يعني الأمان.
- أخطاء 401/429/مهلة → `error` دون تعطيل بقية الفحص.

## 4) OpenRouter (Qwen + بحث ويب)

- `POST https://openrouter.ai/api/v1/chat/completions`، `Authorization: Bearer $OPENROUTER_API_KEY`.
- النموذج: `OPENROUTER_MODEL` (افتراضي `qwen/qwen3-235b-a22b`).
- عند `search: true` (التحقق من المعلومات) تُضاف الأداة:
  ```json
  { "type": "openrouter:web_search", "parameters": { "engine": "auto", "max_results": 5 } }
  ```
- تُستخرج الاستشهادات من `choices[0].message.annotations` (url_citation) وتُدمج مع مصادر JSON التي يعيدها النموذج.
- 402 → «انتهى الرصيد»، 429 → «تجاوز حد الاستخدام»، 401 → «مفتاح غير صالح» — كلها رسائل عربية دون إخفاء أن النتيجة لم تكتمل.
- التحكم في التكلفة: `max_tokens` محدود، حد طلبات لكل IP، حد 5 نتائج بحث، طلب JSON صارم، وعدم استخدام البحث إلا في مسار التحقق.

## 5) Vercel AI Gateway (بديل)

- يُستخدم تلقائيًا إن لم يوجد `OPENROUTER_API_KEY` عبر AI SDK (`generateText`) بمعرّفات مثل `alibaba/qwen3.8-flash` وللبحث `perplexity/sonar`.
- في بيئة التطوير الحالية أعاد Gateway خطأ `customer_verification_required` (يتطلب رصيدًا/بطاقة)، فظهرت للمستخدم رسالة «خدمة الذكاء الاصطناعي غير مفعّلة حاليًا: إضافة OPENROUTER_API_KEY أو تفعيل رصيد Vercel AI Gateway…» بدل نتيجة وهمية.

## 6) Have I Been Pwned — Pwned Passwords

- `GET https://api.pwnedpasswords.com/range/{first5ofSHA1}` مع `Add-Padding: true` عبر خادمنا (`/api/passwords/range`).
- المتصفح يحسب SHA-1 عبر `crypto.subtle`، يرسل 5 أحرف فقط، ويطابق البقية محليًا. لا مفتاح مطلوب، ولا يُخزَّن شيء.

## 7) Supabase

- `@supabase/ssr` لعملاء المتصفح والخادم مع كوكيز، و`@supabase/supabase-js` للعميل الخدمي في `/api/auth/signup` فقط، و`scripts/seed.mjs` عبر REST.
- الجلسة تُحدَّث في `proxy.ts`؛ RLS هو خط الحماية الفعلي للبيانات.

## 8) مصادر داخل المتصفح

- `@zxing/browser` لقراءة QR (صورة أو كاميرا بإذن)، `exifr` لبيانات EXIF، `zxcvbn` لقوة كلمات المرور، Web Crypto للتوليد وSHA-1/SHA-256.

## ما ينتظر مفاتيح

| الميزة | ما تحتاجه | السلوك الحالي بدونها |
|---|---|---|
| سمعة الروابط/الملفات/النطاقات/IP | `KASPERSKY_API_KEY` | التحليل البنيوي والهيكلي يعمل؛ المصدر يظهر «غير مهيأ» |
| مطابقة URLhaus | `URLHAUS_AUTH_KEY` | المصدر يظهر «غير مهيأ» |
| التحقق من المعلومات بالبحث | `OPENROUTER_API_KEY` (أو رصيد Gateway) | رسالة واضحة + إرشادات تحقق يدوي؛ فحص الرابط يعمل |
| المساعد الذكي وتفسير الرسائل | نفس ما سبق | المساعد يعرض رسالة غير مفعّل؛ تحليل الرسائل بالقواعد يعمل |
