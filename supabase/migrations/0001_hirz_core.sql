-- HIRZ (حِرْز) core schema
-- Sections: profiles & admin, scan history, reports, fact checks, academy,
-- assessments, digital wellbeing, notifications, audit logs, editable content.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles & admin helpers
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.status = 'active'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- User activity tables
-- ---------------------------------------------------------------------------
create table if not exists public.scan_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('file', 'url', 'domain', 'ip', 'qr', 'message', 'image')),
  target text not null,
  target_detail text,
  verdict text not null default 'unknown',
  severity text not null default 'unknown' check (severity in ('critical', 'high', 'medium', 'low', 'none', 'unknown')),
  source text not null default 'hirz',
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists scan_history_user_created_idx on public.scan_history (user_id, created_at desc);

create table if not exists public.threat_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  report_type text not null check (report_type in ('phishing_link', 'fraud_page', 'phishing_message', 'impersonation', 'fraud_attempt', 'digital_threat', 'other')),
  target text not null,
  details text,
  is_anonymous boolean not null default false,
  status text not null default 'new' check (status in ('new', 'reviewing', 'verified', 'unconfirmed', 'rejected', 'closed')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists threat_reports_status_created_idx on public.threat_reports (status, created_at desc);

create table if not exists public.incident_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  incident_type text not null,
  notes text,
  steps_completed jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists incident_reports_user_idx on public.incident_reports (user_id, created_at desc);

create table if not exists public.fact_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  input_kind text not null check (input_kind in ('text', 'url', 'image')),
  input_excerpt text not null,
  verdict text not null,
  confidence integer not null default 0 check (confidence between 0 and 100),
  report jsonb not null default '{}'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  provider text,
  created_at timestamptz not null default now()
);
create index if not exists fact_checks_user_idx on public.fact_checks (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Academy
-- ---------------------------------------------------------------------------
create table if not exists public.academy_courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text,
  description text,
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  accent text not null default 'cyan',
  icon text not null default 'shield',
  order_index integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academy_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  slug text not null,
  title text not null,
  summary text,
  content text not null,
  duration_minutes integer not null default 5,
  order_index integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, slug)
);

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  lesson_id uuid references public.academy_lessons(id) on delete cascade,
  question text not null,
  options jsonb not null,
  correct_index integer not null check (correct_index between 0 and 5),
  explanation text not null,
  order_index integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists quiz_questions_lesson_idx on public.quiz_questions (lesson_id, order_index);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  lesson_id uuid references public.academy_lessons(id) on delete set null,
  score integer not null default 0,
  total integer not null default 0,
  answers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.academy_lessons(id) on delete cascade,
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

-- ---------------------------------------------------------------------------
-- Assessments & wellbeing
-- ---------------------------------------------------------------------------
create table if not exists public.security_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('privacy', 'security')),
  score integer not null,
  max_score integer not null,
  band text not null,
  answers jsonb not null default '[]'::jsonb,
  findings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists security_assessments_user_idx on public.security_assessments (user_id, created_at desc);

create table if not exists public.wellbeing_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('usage', 'focus')),
  minutes integer not null check (minutes > 0 and minutes <= 1440),
  occurred_on date not null default current_date,
  label text,
  created_at timestamptz not null default now()
);
create index if not exists wellbeing_logs_user_date_idx on public.wellbeing_logs (user_id, occurred_on desc);

create table if not exists public.wellbeing_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug text not null,
  completed_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, slug, completed_on)
);

-- ---------------------------------------------------------------------------
-- Notifications, audit & editable content
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text,
  kind text not null default 'info',
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.safety_tips (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'general',
  title text not null,
  body text not null,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Signup trigger: profile, first account becomes bootstrap admin, welcome note
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
  v_name text;
begin
  perform pg_advisory_xact_lock(736423);
  v_name := coalesce(nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''), split_part(coalesce(new.email, ''), '@', 1));
  if not exists (select 1 from public.profiles where role = 'admin') then
    v_role := 'admin';
  else
    v_role := 'user';
  end if;
  insert into public.profiles (id, display_name, role)
  values (new.id, left(v_name, 80), v_role)
  on conflict (id) do nothing;
  insert into public.notifications (user_id, title, body, kind, href)
  values (new.id, 'مرحباً بك في حِرْز', 'حسابك جاهز. ابدأ بفحص أول رابط أو ملف، أو تعلّم الأساسيات من الأكاديمية.', 'welcome', '/workspace');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Admin RPCs (server-verified; never trust client-supplied roles)
-- ---------------------------------------------------------------------------
create or replace function public.admin_update_user_role(p_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_role not in ('user', 'admin') then
    raise exception 'invalid_role';
  end if;
  if p_user_id = auth.uid() and p_role <> 'admin' then
    raise exception 'cannot_change_own_role';
  end if;
  update public.profiles set role = p_role, updated_at = now() where id = p_user_id;
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'user.role_changed', 'profile', p_user_id::text, jsonb_build_object('role', p_role));
end;
$$;

create or replace function public.admin_set_user_status(p_user_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_status not in ('active', 'suspended') then
    raise exception 'invalid_status';
  end if;
  if p_user_id = auth.uid() and p_status = 'suspended' then
    raise exception 'cannot_suspend_self';
  end if;
  update public.profiles set status = p_status, updated_at = now() where id = p_user_id;
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'user.status_changed', 'profile', p_user_id::text, jsonb_build_object('status', p_status));
end;
$$;

revoke all on function public.admin_update_user_role(uuid, text) from public;
revoke all on function public.admin_set_user_status(uuid, text) from public;
grant execute on function public.admin_update_user_role(uuid, text) to authenticated;
grant execute on function public.admin_set_user_status(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.scan_history enable row level security;
alter table public.threat_reports enable row level security;
alter table public.incident_reports enable row level security;
alter table public.fact_checks enable row level security;
alter table public.academy_courses enable row level security;
alter table public.academy_lessons enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.security_assessments enable row level security;
alter table public.wellbeing_logs enable row level security;
alter table public.wellbeing_challenges enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.app_settings enable row level security;
alter table public.safety_tips enable row level security;

-- profiles
create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- scan_history
create policy "scan_history_select_own" on public.scan_history
  for select to authenticated using (user_id = auth.uid());
create policy "scan_history_select_admin" on public.scan_history
  for select to authenticated using (public.is_admin());
create policy "scan_history_insert_own" on public.scan_history
  for insert to authenticated with check (user_id = auth.uid());
create policy "scan_history_delete_own" on public.scan_history
  for delete to authenticated using (user_id = auth.uid());
create policy "scan_history_delete_admin" on public.scan_history
  for delete to authenticated using (public.is_admin());

-- threat_reports (guests may submit; identity is never public)
create policy "threat_reports_insert_any" on public.threat_reports
  for insert to anon, authenticated with check (user_id is null or user_id = auth.uid());
create policy "threat_reports_select_own_or_admin" on public.threat_reports
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "threat_reports_update_admin" on public.threat_reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "threat_reports_delete_admin" on public.threat_reports
  for delete to authenticated using (public.is_admin());

-- incident_reports
create policy "incident_reports_select_own_or_admin" on public.incident_reports
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "incident_reports_insert_own" on public.incident_reports
  for insert to authenticated with check (user_id = auth.uid());
create policy "incident_reports_update_own" on public.incident_reports
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "incident_reports_delete_own" on public.incident_reports
  for delete to authenticated using (user_id = auth.uid());

-- fact_checks
create policy "fact_checks_select_own_or_admin" on public.fact_checks
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "fact_checks_insert_own" on public.fact_checks
  for insert to authenticated with check (user_id = auth.uid());
create policy "fact_checks_delete_own" on public.fact_checks
  for delete to authenticated using (user_id = auth.uid());

-- academy content: public read of published rows, admin manage everything
create policy "academy_courses_select" on public.academy_courses
  for select to anon, authenticated using (published or public.is_admin());
create policy "academy_courses_admin_insert" on public.academy_courses
  for insert to authenticated with check (public.is_admin());
create policy "academy_courses_admin_update" on public.academy_courses
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "academy_courses_admin_delete" on public.academy_courses
  for delete to authenticated using (public.is_admin());

create policy "academy_lessons_select" on public.academy_lessons
  for select to anon, authenticated using (published or public.is_admin());
create policy "academy_lessons_admin_insert" on public.academy_lessons
  for insert to authenticated with check (public.is_admin());
create policy "academy_lessons_admin_update" on public.academy_lessons
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "academy_lessons_admin_delete" on public.academy_lessons
  for delete to authenticated using (public.is_admin());

create policy "quiz_questions_select" on public.quiz_questions
  for select to anon, authenticated using (true);
create policy "quiz_questions_admin_insert" on public.quiz_questions
  for insert to authenticated with check (public.is_admin());
create policy "quiz_questions_admin_update" on public.quiz_questions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "quiz_questions_admin_delete" on public.quiz_questions
  for delete to authenticated using (public.is_admin());

-- quiz_attempts / lesson_progress
create policy "quiz_attempts_select_own_or_admin" on public.quiz_attempts
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "quiz_attempts_insert_own" on public.quiz_attempts
  for insert to authenticated with check (user_id = auth.uid());
create policy "lesson_progress_select_own_or_admin" on public.lesson_progress
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "lesson_progress_insert_own" on public.lesson_progress
  for insert to authenticated with check (user_id = auth.uid());
create policy "lesson_progress_update_own" on public.lesson_progress
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- security_assessments
create policy "security_assessments_select_own_or_admin" on public.security_assessments
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "security_assessments_insert_own" on public.security_assessments
  for insert to authenticated with check (user_id = auth.uid());
create policy "security_assessments_delete_own" on public.security_assessments
  for delete to authenticated using (user_id = auth.uid());

-- wellbeing
create policy "wellbeing_logs_select_own" on public.wellbeing_logs
  for select to authenticated using (user_id = auth.uid());
create policy "wellbeing_logs_insert_own" on public.wellbeing_logs
  for insert to authenticated with check (user_id = auth.uid());
create policy "wellbeing_logs_delete_own" on public.wellbeing_logs
  for delete to authenticated using (user_id = auth.uid());
create policy "wellbeing_challenges_select_own" on public.wellbeing_challenges
  for select to authenticated using (user_id = auth.uid());
create policy "wellbeing_challenges_insert_own" on public.wellbeing_challenges
  for insert to authenticated with check (user_id = auth.uid());
create policy "wellbeing_challenges_delete_own" on public.wellbeing_challenges
  for delete to authenticated using (user_id = auth.uid());

-- notifications
create policy "notifications_select_own" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "notifications_update_own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications_delete_own" on public.notifications
  for delete to authenticated using (user_id = auth.uid());
create policy "notifications_insert_admin" on public.notifications
  for insert to authenticated with check (public.is_admin());

-- audit logs
create policy "audit_logs_select_admin" on public.admin_audit_logs
  for select to authenticated using (public.is_admin());
create policy "audit_logs_insert_admin" on public.admin_audit_logs
  for insert to authenticated with check (public.is_admin());

-- app settings & tips
create policy "app_settings_select_all" on public.app_settings
  for select to anon, authenticated using (true);
create policy "app_settings_insert_admin" on public.app_settings
  for insert to authenticated with check (public.is_admin());
create policy "app_settings_update_admin" on public.app_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "safety_tips_select" on public.safety_tips
  for select to anon, authenticated using (published or public.is_admin());
create policy "safety_tips_insert_admin" on public.safety_tips
  for insert to authenticated with check (public.is_admin());
create policy "safety_tips_update_admin" on public.safety_tips
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "safety_tips_delete_admin" on public.safety_tips
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Privileges (RLS alone is not enough: tables also need grants)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

grant select, insert, delete on public.scan_history to authenticated;

grant insert (report_type, target, details, is_anonymous) on public.threat_reports to anon, authenticated;
grant select on public.threat_reports to authenticated;
grant update (status, admin_notes) on public.threat_reports to authenticated;
grant delete on public.threat_reports to authenticated;

grant select, insert, update, delete on public.incident_reports to authenticated;
grant select, insert, delete on public.fact_checks to authenticated;

grant select on public.academy_courses, public.academy_lessons, public.quiz_questions to anon, authenticated;
grant insert, update, delete on public.academy_courses, public.academy_lessons, public.quiz_questions to authenticated;

grant select, insert on public.quiz_attempts to authenticated;
grant select, insert, update on public.lesson_progress to authenticated;

grant select, insert, delete on public.security_assessments to authenticated;
grant select, insert, delete on public.wellbeing_logs to authenticated;
grant select, insert, delete on public.wellbeing_challenges to authenticated;

grant select, update, delete on public.notifications to authenticated;
grant insert on public.notifications to authenticated;

grant select, insert on public.admin_audit_logs to authenticated;

grant select on public.app_settings to anon, authenticated;
grant insert, update on public.app_settings to authenticated;

grant select on public.safety_tips to anon, authenticated;
grant insert, update, delete on public.safety_tips to authenticated;

grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists threat_reports_set_updated_at on public.threat_reports;
create trigger threat_reports_set_updated_at before update on public.threat_reports
  for each row execute function public.set_updated_at();

drop trigger if exists incident_reports_set_updated_at on public.incident_reports;
create trigger incident_reports_set_updated_at before update on public.incident_reports
  for each row execute function public.set_updated_at();

drop trigger if exists academy_courses_set_updated_at on public.academy_courses;
create trigger academy_courses_set_updated_at before update on public.academy_courses
  for each row execute function public.set_updated_at();

drop trigger if exists academy_lessons_set_updated_at on public.academy_lessons;
create trigger academy_lessons_set_updated_at before update on public.academy_lessons
  for each row execute function public.set_updated_at();

drop trigger if exists safety_tips_set_updated_at on public.safety_tips;
create trigger safety_tips_set_updated_at before update on public.safety_tips
  for each row execute function public.set_updated_at();

drop trigger if exists app_settings_set_updated_at on public.app_settings;
create trigger app_settings_set_updated_at before update on public.app_settings
  for each row execute function public.set_updated_at();
