# التكاملات الخارجية وواجهات API

## 1) واجهات المنصة الداخلية (Route Handlers)

جميعها `runtime = 'nodejs'`، تتحقق من المدخلات بـZod، وتطبّق حدًّا معدلًا في الذاكرة لكل IP (`lib/rate-limit.ts`). الأخطاء تُعاد برسائل عربية مفهومة دون كشف تفاصيل تقنية أو مفاتيح.

| المسار | الطريقة | المدخل | المخرج |
|---|---|---|---|
| `/api/scan/file` | POST (multipart) | `file` ≤ 4MB | `{ report }` — SHA-256/SHA-1، النوع الحقيقي، ونتيجة فحص Kaspersky OpenTIP الكامل (Zone/FileStatus/DetectionsInfo)، وتوصيات |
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
- فحص الملفات (`/api/scan/file`) — بحث بالبصمة أولًا ثم رفع الملف فقط عند الحاجة:
  - `GET /search/hash?request={SHA256}` أولًا (≈1 ثانية): التصنيف الحاسم (Zone غير Grey أو FileStatus نهائي) يُعاد فورًا دون رفع، والمعروف غير المصنّف (Grey) تُقرأ حالته من `getresult/file` دون إعادة رفع، و404 يعني بصمة غير معروفة فيُرفع الملف.
  - `POST /scan/file?filename={NAME}` بجسم ثنائي `application/octet-stream` للملف كاملًا؛ حد التطبيق 4MB ليبقى ضمن حد جسم الطلب في Vercel.
  - `POST /getresult/file?request={SHA256}` لقراءة التقرير الكامل ومتابعة الفحص حتى اكتماله؛ الاستطلاع يبدأ كل 4 ثوانٍ ثم يتباعد تدريجيًا حتى 10 ثوانٍ ضمن ميزانية ~105 ثوانٍ للفحص كاملًا (سقف المسار 120 ثانية)، مع مهلة 30 ثانية للرفع و8 ثوانٍ لكل قراءة نتيجة. البصمة المعروفة غير المصنّفة تُتابَع بنفس الاستطلاع دون إعادة رفع.
  - في الواجهة: إن عاد `scan_in_progress` تُعاد نفس العملية تلقائيًا كل ~4 ثوانٍ (البصمة معروفة حينها فلا يُرفع الملف مجددًا) حتى صدور تصنيف نهائي أو انتهاء نافذة متابعة مدتها 10 دقائق، مع مؤقّت زمني وزر لإيقاف الانتظار وعرض الحالة الحالية.
  - تسمية النتيجة غير الحاسمة لملف (`unknown` أو `scan_in_progress`) تظهر بعنوان «لم يعثر الموقع على تهديدات حتى الآن» بنفس لون الخطورة «غير معروف» (ليست خضراء)، مع تنبيه «فحص أولي غير مكتمل» وتوصية بفحص الملف ببرنامج حماية محدّث.
  - قراءة `Zone` و`FileGeneralInfo.FileStatus` (Malware / Adware and other / Clean / No threats detected) و`Status` (complete / in progress / not started) و`DetectionsInfo`/`Detections`/`DynamicDetections`.
  - التصنيف: Red/Malware → `malware`/`critical`، Orange/Adware and other → `adware_or_suspicious`/`high`، Yellow → `possibly_suspicious`/`medium`، Green/Clean/No threats detected → `clean`/`none`، ما زال قيد الفحص → `scan_in_progress`، غير ذلك → `unknown`.
  - 413 → رسالة تجاوز حد الحجم لدى Kaspersky، 400 → ملف مرفوض/غير مدعوم، 401/403/429 → تجربة المفتاح الاحتياطي ثم رسالة خطأ واضحة.
- الاستعلامات الأخرى (روابط/نطاقات/IP):
  - `GET /search/url?request={URL}` (الرابط مُرمّز عبر `URLSearchParams`) — تتطلب Kaspersky مسارًا في الرابط؛ الرابط الجذري مثل `example.com/` يُرفض بـ 400 لذلك لا يُستدعى فحص URL له ويُكتفى بفحص النطاق
  - `GET /search/domain?request={DOMAIN}`
  - `GET /search/ip?request={IP}`
  - `GET /search/hash?request={SHA256}` هو أول ما يُستدعى في فحص الملفات قبل الرفع.
- قراءة دفاعية للاستجابة: `Zone` (Red/Orange/Yellow/Green/Grey) → `malicious/suspicious/possibly_suspicious/clean/unknown`، مع `Category` و`FileDetections` و`Statistics` عند وجودها.
- الحالات: 404 → `not_found` («لا توجد بيانات» لا «سليم»)، 401/403 → خطأ توثيق، 429 → تجاوز الحد، مهلة 15 ثانية للاستعلامات و8/30/8 ثوانٍ لفحص الملفات → خطأ اتصال.
- إن لم يوجد المفتاح: `status=not_configured` وتظهر للمستخدم بوضوح.

## 3) URLhaus (abuse.ch)

- `POST https://urlhaus-api.abuse.ch/v1/url/`، Header `Auth-Key: $URLHAUS_AUTH_KEY` (وإن فشل التوثيق/الحد يُجرَّب `URLHAUS_AUTH_KEY_2` تلقائيًا)، Body `application/x-www-form-urlencoded` → `url={URL}`.
- `query_status: ok` → تصنيف `threat` (malware_download/phishing/…) إلى critical + تفاصيل (حالة الرابط، الوسوم، تاريخ الإضافة).
- `no_results` → `not_found` مع التنبيه: عدم الإدراج لا يعني الأمان.
- أخطاء 401/429/مهلة → `error` دون تعطيل بقية الفحص.

## 4) OpenRouter (نموذج مجاني، بدون بحث مدفوع)

- `POST https://openrouter.ai/api/v1/chat/completions`، `Authorization: Bearer $OPENROUTER_API_KEY_3` أولًا، ثم `OPENROUTER_API_KEY_2` ثم `OPENROUTER_API_KEY` كمفاتيح احتياطية عند رفض المفتاح (401) أو نفاد حصته/رصيده (402/403/429). لا تُجرَّب المفاتيح الاحتياطية عند أخطاء الشبكة أو المهلة.
- النموذج الأساسي: أقوى نموذج مجاني متاح على OpenRouter حاليًا وهو INTELLECT-4 من Prime Intellect (`prime-intellect/intellect-4:free`) عبر `OPENROUTER_MODEL` ثم `OPENROUTER_MODEL_2` ثم الافتراضي نفسه. لا يوجد أي تحويل إلى نموذج مدفوع.
- سلسلة البدائل المجانية: إن أعاد النموذج الحالي ضغطًا من المزوّد (429/503/529 أو «Provider returned error» أو «temporarily rate-limited upstream») أو نفاد حصة/رصيد أو مهلة أو استجابة فارغة، ينتقل الطلب فورًا إلى النموذج المجاني التالي بالترتيب: `z-ai/glm-5.3:free` ثم `nvidia/nemotron-3.5-super-vl:free` ثم `recursive/flint-v1.1:free`. يمكن تجاوز الترتيب عبر `OPENROUTER_FALLBACK_MODEL` و`OPENROUTER_FALLBACK_MODEL_2` (قيم اختيارية)، وكلها نماذج مجانية (0$ للطلب).
- أُزيلت أداة `openrouter:web_search` بالكامل من الطلبات (كانت تتطلب رصيدًا مدفوعًا)، فلا يُرسل حقل `tools` إطلاقًا. البحث في مسار التحقق من المعلومات داخلي ومجاني بلا مفاتيح (`lib/services/web-search.ts`: Google News RSS + Wikipedia API + Bing) وتُمرَّر النتائج إلى النموذج كمصادر أولية.
- يُرسل `reasoning: { effort: "low" }` لأن INTELLECT-4 نموذج استدلالي يرفض تعطيل الاستدلال صراحةً (`Reasoning is mandatory for this endpoint`)، وبالجهد المنخفض يبقى داخل `max_tokens` الصغيرة (مثل 600 لتفسير الرسائل) بدل استهلاكها كلها في استدلال خفي وإعادة محتوى فارغ.
- لكل محاولة مهلة محسوبة من الزمن المتبقي مع حجز جزء لكل نموذج لاحق (7 ثوانٍ لكل نموذج متبقٍّ) وسقف زمني إجمالي (زمن `timeoutMs` للطلب)، فلا يمنع نموذج بطيء تجربة بقية النماذج.
- تُستخرج الاستشهادات من `choices[0].message.annotations` إن وُجدت وتُدمج مع مصادر JSON التي يعيدها النموذج ومصادر البحث الداخلي.
- 402/403 → «انتهى الرصيد»، 429 يومي → «انتهت حصة الطلبات اليومية»، 401 → «مفتاح غير صالح»، 429/503 عابر → «جميع النماذج المجانية مشغولة حاليًا» — لا تظهر هذه الرسائل إلا بعد فشل المفاتيح والنماذج كلها، دون إخفاء أن النتيجة لم تكتمل.
- النماذج مجانية بالكامل (0$ للطلب)، لذلك ينطبق حد OpenRouter للنماذج المجانية (50 طلبًا يوميًا للحساب الذي لم يشترِ رصيدًا، و1000 للحساب الذي أضاف 10$ فأكثر)، وقد يرفض المزوّد الطلب مؤقتًا عند ازدحامه (429) فتتولى المفاتيح والنماذج الاحتياطية المحاولة.
- التحكم في التكلفة: محاولة واحدة متسلسلة في كل مرة (بلا تشغيل متوازٍ لنماذج متعددة)، `max_tokens` محدود (6000 للتحقق بعد أن كان 4096 يقطع JSON الطويل)، حد طلبات لكل IP، وطلب JSON صارم ومختصر.

## 5) Vercel AI Gateway (بديل)

- يُستخدم تلقائيًا فقط إن غابت كل مفاتيح OpenRouter، عبر AI SDK (`generateText`) بمعرّف `AI_GATEWAY_MODEL` أو `alibaba/qwen3.8-flash`، ودون أي مسار بحث مدفوع.
- في بيئة التطوير الحالية أعاد Gateway خطأ `customer_verification_required` (يتطلب رصيدًا/بطاقة)، فظهرت للمستخدم رسالة «خدمة الذكاء الاصطناعي غير مفعّلة حاليًا…» بدل نتيجة وهمية.

## 6) Have I Been Pwned — Pwned Passwords

- `GET https://api.pwnedpasswords.com/range/{first5ofSHA1}` مع `Add-Padding: true` عبر خادمنا (`/api/passwords/range`).
- المتصفح يحسب SHA-1 عبر `crypto.subtle`، يرسل 5 أحرف فقط، ويطابق البقية محليًا. لا مفتاح مطلوب، ولا يُخزَّن شيء.

## 7) Supabase

- `@supabase/ssr` لعملاء المتصفح والخادم مع كوكيز، و`@supabase/supabase-js` للعميل الخدمي في `/api/auth/signup` فقط، و`scripts/seed.mjs` عبر REST.
- الجلسة تُحدَّث في `proxy.ts`؛ RLS هو خط الحماية الفعلي للبيانات.

## 8) مصادر داخل المتصفح

- `@zxing/browser` لقراءة QR (صورة أو كاميرا بإذن)، `exifr` لبيانات EXIF، `zxcvbn` لقوة كلمات المرور، Web Crypto للتوليد وSHA-1/SHA-256.

## حالة المفاتيح الحالية

| الميزة | المتغيرات | الحالة الحالية | السلوك عند غيابها |
|---|---|---|---|
| فحص الملفات وسمعة الروابط/النطاقات/IP | `KASPERSKY_API_KEY` (و`KASPERSKY_API_KEY_2` احتياطي) | مضاف ويعمل | التحليل البنيوي والهيكلي يعمل؛ المصدر يظهر «غير مهيأ» |
| مطابقة URLhaus | `URLHAUS_AUTH_KEY` (و`URLHAUS_AUTH_KEY_2` احتياطي) | مضاف ويعمل | المصدر يظهر «غير مهيأ» |
| التحقق من المعلومات بالبحث | `OPENROUTER_API_KEY_3` ثم `OPENROUTER_API_KEY_2` ثم `OPENROUTER_API_KEY` + بحث داخلي مجاني | مضاف ويعمل | رسالة واضحة + إرشادات تحقق يدوي؛ فحص الرابط يعمل |
| المساعد الذكي وتفسير الرسائل | نفس مفاتيح OpenRouter أو رصيد Gateway | مضاف ويعمل عبر OpenRouter | المساعد يعرض رسالة غير مفعّل؛ تحليل الرسائل بالقواعد يعمل |
| Vercel AI Gateway | `AI_GATEWAY_MODEL` (بديل) | متصل بلا رصيد (`customer_verification_required`) | يُستخدم فقط عند غياب كل مفاتيح OpenRouter |

> حالة المفاتيح: `OPENROUTER_API_KEY_3` هو المفتاح الأساسي، ويأتي بعده `OPENROUTER_API_KEY_2` ثم `OPENROUTER_API_KEY` عند نفاد الحصة أو رفض المفتاح. النموذج المجاني `prime-intellect/intellect-4:free` (INTELLECT-4 من Prime Intellect) عبر OpenRouter مباشرة، دون أداة `openrouter:web_search` المدفوعة؛ البحث في التحقق من المعلومات مجاني وداخلي. فحص الملفات يبحث أولًا عن بصمة SHA-256 في Kaspersky OpenTIP عبر `search/hash`، وإن لم تكن معروفة يرفع الملف كاملًا حتى 4MB عبر `scan/file` ثم `getresult/file`.
