# مخطط قاعدة البيانات والصلاحيات

المصدر: `supabase/migrations/0001_hirz_core.sql` ثم `0002_harden_profile_privileges.sql` ثم `0003_phishing_sim_and_game_scores.sql` ثم `0004_game_leaderboard.sql` (طُبّقت على مشروع Supabase المتصل). جميع الجداول تحتوي `enable row level security`، والمجموع 19 جدولًا.

## الجداول

| الجدول | الغرض | أهم الأعمدة | سياسات الوصول (RLS) |
|---|---|---|---|
| `profiles` | بيانات المستخدم ودوره | `id` (=auth.users)، `display_name`، `role` (user/admin)، `status` (active/suspended) | SELECT: صاحب الحساب أو المدير. UPDATE: صاحب الحساب فقط (وممنوح له عمود `display_name` فقط) |
| `scan_history` | سجل الفحوصات | `type` (file/url/domain/ip/qr/message/image)، `target`، `verdict`، `severity`، `source`، `summary` jsonb | SELECT/INSERT/DELETE: المالك. SELECT/DELETE: المدير |
| `threat_reports` | بلاغات التهديدات | `report_type`، `target`، `details`، `is_anonymous`، `status` (new/reviewing/verified/unconfirmed/rejected/closed)، `admin_notes` | INSERT: anon + authenticated بشرط `user_id is null or = auth.uid()`. SELECT: المالك أو المدير. UPDATE(status, admin_notes)/DELETE: المدير |
| `incident_reports` | حالات الحوادث المحفوظة | `incident_type`، `notes`، `steps_completed` jsonb | CRUD: المالك. SELECT: المدير |
| `fact_checks` | نتائج التحقق | `input_kind`، `input_excerpt`، `verdict`، `confidence`، `report` jsonb، `sources` jsonb، `provider` | SELECT/INSERT/DELETE: المالك. SELECT: المدير |
| `academy_courses` | المسارات | `slug` فريد، `title`، `level`، `accent`، `icon`، `order_index`، `published` | SELECT: anon/authenticated للمنشور (أو المدير). الكتابة: المدير |
| `academy_lessons` | الدروس | `course_id` FK cascade، `slug` (فريد لكل مسار)، `content`، `duration_minutes`، `order_index`، `published` | كما أعلاه |
| `quiz_questions` | الأسئلة | `course_id`، `lesson_id`، `question`، `options` jsonb، `correct_index`، `explanation` | SELECT: anon/authenticated. الكتابة: المدير |
| `quiz_attempts` | نتائج الاختبارات | `course_id`، `lesson_id`، `score`، `total`، `answers` jsonb | SELECT/INSERT: المالك. SELECT: المدير. (لا يوجد delete) |
| `lesson_progress` | إكمال الدروس | `user_id`، `lesson_id`، `course_id`، فريد `(user_id, lesson_id)` | SELECT/INSERT/UPDATE: المالك. SELECT: المدير |
| `security_assessments` | تقييمات الخصوصية والأمان | `kind` (privacy/security)، `score`، `max_score`، `band`، `answers`، `findings` | SELECT/INSERT/DELETE: المالك. SELECT: المدير |
| `wellbeing_logs` | وقت الاستخدام والتركيز | `kind` (usage/focus)، `minutes` (1..1440)، `occurred_on`، `label` | SELECT/INSERT/DELETE: المالك |
| `phishing_sim_runs` | جولات محاكي رسائل التصيد | `score` (0..`total`)، `total` (1..50)، `best_streak`، `answers` jsonb (معرّف الرسالة، القناة، التصنيف الصحيح، اختيار المستخدم، هل الإجابة صحيحة) | SELECT: المالك أو المدير. INSERT/DELETE: المالك. لا صلاحيات لـ`anon` |
| `game_scores` | نتائج لعبة حارس البيانات | `game` (حاليًا `data-guardian` فقط)، `score` (0..100000)، `best_combo` (0..999)، `duration_seconds` (0..3600) | SELECT: المالك أو المدير. INSERT/DELETE: المالك. لا صلاحيات لـ`anon` (القراءة العامة تمر عبر `get_game_leaderboard` فقط) |
| `wellbeing_challenges` | التحديات اليومية | `slug`، `completed_on`، فريد `(user_id, slug, completed_on)` | SELECT/INSERT/DELETE: المالك |
| `notifications` | تنبيهات المستخدم | `title`، `body`، `kind`، `href`، `read_at` | SELECT/UPDATE/DELETE: المالك. INSERT: المدير (وأيضًا داخل تريغر التسجيل) |
| `admin_audit_logs` | تدقيق العمليات الإدارية | `actor_id`، `action`، `target_type`، `target_id`، `details` | SELECT/INSERT: المدير فقط |
| `app_settings` | إعدادات عامة | `key` PK، `value` jsonb | SELECT: anon/authenticated. INSERT/UPDATE: المدير |
| `safety_tips` | نصائح أمنية | `category`، `title`، `body`، `published` | SELECT: anon/authenticated للمنشور. الكتابة: المدير |

## الدوال (security definer مع `set search_path = ''`)

- `is_admin()` — يعيد true إذا كان المستخدم الحالي مديرًا نشطًا. ممنوح لـ`authenticated`.
- `handle_new_user()` — تريغر بعد إنشاء مستخدم في `auth.users`: قفل استشاري، منح `admin` لأول حساب فقط عندما تكون قاعدة البيانات جديدة بلا أي صفوف في `profiles` والباقي `user`، إنشاء `profile` و`notification` ترحيبية.
- `admin_update_user_role(p_user_id, p_role)` — يتحقق من `is_admin()`، يمنع تغيير دور النفس، يحدث `profiles`، يسجل في `admin_audit_logs`.
- `admin_set_user_status(p_user_id, p_status)` — مماثل، يمنع إيقاف النفس.
- `set_updated_at()` — تريغر لتحديث `updated_at`.
- `get_game_leaderboard(p_game, p_limit)` (Migration 0004) — دالة قراءة عامة (`stable`) للوحة الصدارة: تأخذ أفضل جولة لكل لاعب نشط، ترتّبها بـ`rank()` مع كسر التعادل بـ`best_combo` ثم الأقدم، وتعيد `rank, player_name, score, best_combo, achieved_at, is_me, total_players` فقط. `p_limit` محصور بين 1 و50، وتُضاف دائمًا نتيجة المتصل إن كانت خارج الحد الأعلى (لتمييزها بـ`is_me`). ممنوحة لـ`anon` و`authenticated` و`service_role`، ولا تعيد `user_id` ولا البريد.

## تشديد الصلاحيات (Migration 0002)

- `revoke all on table public.profiles from anon, authenticated` ثم `grant select` لـ`authenticated` و`grant update (display_name)` فقط؛ لا يستطيع المستخدم تعديل `role` أو `status` عبر PostgREST حتى لو كان صفّه.
- إلغاء EXECUTE الافتراضي عن الدوال: `handle_new_user()` محجوبة عن الجميع، و`admin_*` متاحة لـ`authenticated` مع تحقق `is_admin()` داخليًا، و`is_admin()` متاحة للجميع لأن السياسات تحتاجها.
- ترقية `admin` التلقائية تحدث فقط لأول حساب في قاعدة جديدة بلا أي ملفات شخصية، لا كلما غاب أي مدير.

## اختبار العزل الذي أُجري فعليًا

| السيناريو | النتيجة |
|---|---|
| زائر (`anon`) يحاول القراءة أو الإدراج في `phishing_sim_runs` أو `game_scores` | `401` / `42501 permission denied` (لا صلاحيات جداول لـ`anon`) |
| زائر أو لاعب يستدعي `get_game_leaderboard` | أفضل نتيجة لكل لاعب نشط مع اسم العرض والمرتبة فقط؛ `is_me=false` للزائر و`true` لصاحب النتيجة، وبلا أي `user_id` أو بريد |
| مستخدم مسجّل يقرأ جولاته ونتائج لعبه | يرى صفوفه فقط |
| مستخدم مسجّل يحاول إدراج جولة محاكي بـ`user_id` لمستخدم آخر | `403` (سياسة RLS `phishing_sim_runs_insert_own`) |
| مستخدم مسجّل يحذف جولة أو نتيجة لعبة من `/reports` | نجاح، والعدّاد يتحدث فورًا |
| مستخدم عادي يحاول قراءة فحوصات مستخدم آخر | لا يرى إلا فحوصاته (`[]` أو سجلاته فقط) |
| مستخدم عادي يدرج `scan_history` باسم `user_id` لمستخدم آخر | رفض `403` (سياسة RLS) |
| مستخدم عادي يستدعي `admin_update_user_role` | خطأ `42501 not_authorized` |
| مستخدم عادي يقرأ `admin_audit_logs` | `[]` |
| مستخدم عادي يحاول تعديل `role` الخاص به إلى `admin` في `profiles` | مرفوض بصلاحيات الأعمدة (لا يملك UPDATE على العمود) |
| المدير يستدعي `admin_update_user_role` | نجاح `204` + سجل تدقيق `user.role_changed` |
| مستخدم جديد | `profiles.role = 'user'` (أول مستخدم فقط `admin`) + إشعار ترحيبي |

هذه الاختبارات جرت عبر REST API بمفاتيح المستخدمين (Access Tokens) على المشروع المتصل.
