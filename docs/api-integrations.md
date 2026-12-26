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
- Header: `x-api-key: $KASPERSKY_API_KEY` (وإن فشل 401/403/429 يُجرَّب `KASPERSKY_API_KEY_2` تلقائيًا)
- الاستعلامات المستخدمة:
  - `GET /search/hash?request={SHA256}` (لا نرسل الملف؛ لا نستخدم `POST /scan/file` لأنه Sandbox)
  - `GET /search/url?request={URL}` (الرابط مُرمّز عبر `URLSearchParams`) — تتطلب Kaspersky مسارًا في الرابط؛ الرابط الجذري مثل `example.com/` يُرفض بـ 400 لذلك لا يُستدعى فحص URL له ويُكتفى بفحص النطاق
  - `GET /search/domain?request={DOMAIN}`
  - `GET /search/ip?request={IP}`
- قراءة دفاعية للاستجابة: `Zone` (Red/Orange/Yellow/Green/Grey) → `malicious/suspicious/possibly_suspicious/clean/unknown`، مع `Category` و`FileDetections` و`Statistics` عند وجودها.
- الحالات: 404 → `not_found` («لا توجد بيانات» لا «سليم»)، 401/403 → خطأ توثيق، 429 → تجاوز الحد، مهلة 15 ثانية → خطأ اتصال.
- إن لم يوجد المفتاح: `status=not_configured` وتظهر للمستخدم بوضوح.

## 3) URLhaus (abuse.ch)

- `POST https://urlhaus-api.abuse.ch/v1/url/`، Header `Auth-Key: $URLHAUS_AUTH_KEY` (وإن فشل التوثيق/الحد يُجرَّب `URLHAUS_AUTH_KEY_2` تلقائيًا)، Body `application/x-www-form-urlencoded` → `url={URL}`.
- `query_status: ok` → تصنيف `threat` (malware_download/phishing/…) إلى critical + تفاصيل (حالة الرابط، الوسوم، تاريخ الإضافة).
- `no_results` → `not_found` مع التنبيه: عدم الإدراج لا يعني الأمان.
- أخطاء 401/429/مهلة → `error` دون تعطيل بقية الفحص.

## 4) OpenRouter (Qwen + بحث ويب)

- `POST https://openrouter.ai/api/v1/chat/completions`، `Authorization: Bearer $OPENROUTER_API_KEY` (وعند فشل المفتاح الأساسي يُجرَّب `OPENROUTER_API_KEY_2`).
- النموذج: `OPENROUTER_MODEL` ثم `OPENROUTER_MODEL_2`، وإن فشلا (نموذج متوقف، أو حد الرصيد صفر، أو 429 من المزوّد) تُجرَّب نماذج مجانية بالترتيب: `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`، `nvidia/nemotron-3.5-super-vl:free`، `nvidia/nemotron-3.5-lightning:free`، ثم بدائل أخرى.
- يُرسل `reasoning: { enabled: false }` لأن النماذج المجانية الاستدلالية تستهلك كل `max_tokens` في الاستدلال الخفي وتعيد محتوى فارغًا؛ النماذج التي تشترط الاستدلال تُتخطى (400) سريعًا.
- لكل محاولة مهلة قصوى (30 ثانية) وسقف زمني إجمالي (زمن `timeoutMs` للطلب) حتى لا يستهلك نموذج بطيء الميزانية كلها.
- عند `search: true` كانت تُضاف أداة `openrouter:web_search`، لكنها تتطلب رصيدًا مدفوعًا وتفشل مع المفاتيح المجانية (حد الصفر)، لذلك يعتمد مسار التحقق من المعلومات الآن على بحث داخلي بلا مفاتيح (`lib/services/web-search.ts`: Google News RSS + Wikipedia API + Bing) وتُمرَّر النتائج إلى النموذج كمصادر أولية.
- تُستخرج الاستشهادات من `choices[0].message.annotations` (url_citation) وتُدمج مع مصادر JSON التي يعيدها النموذج ومصادر البحث الداخلي.
- 402/403 → «انتهى الرصيد»، 429 → تجاوز حد؛ 404/400/429 من المزوّد → تجربة النموذج التالي؛ 401 → «مفتاح غير صالح» — كلها رسائل عربية دون إخفاء أن النتيجة لم تكتمل.
- الحساب المجاني في OpenRouter محدود بـ 50 طلبًا يوميًا على النماذج المجانية (`free-models-per-day`) ويتجدد 00:00 UTC؛ عند نفادها تظهر رسالة «انتهت حصة الطلبات المجانية اليومية…». إضافة 10$ رصيد ترفع الحد إلى 1000 طلب يوميًا وتفعّل النماذج المدفوعة.
- التحكم في التكلفة: `max_tokens` محدود (4096 للتحقق)، حد طلبات لكل IP، طلب JSON صارم ومختصر، وتنقية نتائج البحث من الشبكات الاجتماعية.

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
| سمعة الروابط/الملفات/النطاقات/IP | `KASPERSKY_API_KEY` (و`KASPERSKY_API_KEY_2` احتياطي) | التحليل البنيوي والهيكلي يعمل؛ المصدر يظهر «غير مهيأ» |
| مطابقة URLhaus | `URLHAUS_AUTH_KEY` (و`URLHAUS_AUTH_KEY_2` احتياطي) | المصدر يظهر «غير مهيأ» |
| التحقق من المعلومات بالبحث | `OPENROUTER_API_KEY` (و`OPENROUTER_API_KEY_2` احتياطي) + بحث الويب الداخلي | رسالة واضحة + إرشادات تحقق يدوي؛ فحص الرابط يعمل |
| المساعد الذكي وتفسير الرسائل | نفس ما سبق | المساعد يعرض رسالة غير مفعّل؛ تحليل الرسائل بالقواعد يعمل |

> حالة المفاتيح: المفاتيح مضافة في المشروع وتعمل. مفتاح OpenRouter الحالي بحد رصيد صفر و`OPENROUTER_MODEL=qwen/qwen3-32b:free` أصبح غير متاح للمجاني، لذلك يعمل التطبيق تلقائيًا عبر نماذج مجانية بديلة؛ لتغيير ذلك اضبط `OPENROUTER_MODEL` على نموذج متاح ورصيد المفتاح.
