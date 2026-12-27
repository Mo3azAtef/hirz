-- HIRZ (حِرْز) — Phishing simulator runs & kids cybersecurity game scores.
-- Both tables are owner-scoped: each signed-in user reads and writes only their own rows.

begin;

create table if not exists public.phishing_sim_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  score integer not null check (score >= 0),
  total integer not null check (total > 0 and total <= 50),
  best_streak integer not null default 0 check (best_streak >= 0),
  answers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint phishing_sim_runs_score_within_total check (score <= total)
);
create index if not exists phishing_sim_runs_user_created_idx on public.phishing_sim_runs (user_id, created_at desc);
create index if not exists phishing_sim_runs_user_score_idx on public.phishing_sim_runs (user_id, score desc);

create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  game text not null default 'data-guardian' check (game in ('data-guardian')),
  score integer not null check (score >= 0 and score <= 100000),
  best_combo integer not null default 0 check (best_combo >= 0 and best_combo <= 999),
  duration_seconds integer not null default 0 check (duration_seconds >= 0 and duration_seconds <= 3600),
  created_at timestamptz not null default now()
);
create index if not exists game_scores_user_created_idx on public.game_scores (user_id, created_at desc);
create index if not exists game_scores_user_score_idx on public.game_scores (user_id, game, score desc);

alter table public.phishing_sim_runs enable row level security;
alter table public.game_scores enable row level security;

revoke all on public.phishing_sim_runs from anon, authenticated;
revoke all on public.game_scores from anon, authenticated;

grant select, insert, delete on public.phishing_sim_runs to authenticated;
grant select, insert, delete on public.game_scores to authenticated;

create policy "phishing_sim_runs_select_own_or_admin" on public.phishing_sim_runs
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "phishing_sim_runs_insert_own" on public.phishing_sim_runs
  for insert to authenticated with check (user_id = auth.uid());
create policy "phishing_sim_runs_delete_own" on public.phishing_sim_runs
  for delete to authenticated using (user_id = auth.uid());

create policy "game_scores_select_own_or_admin" on public.game_scores
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "game_scores_insert_own" on public.game_scores
  for insert to authenticated with check (user_id = auth.uid());
create policy "game_scores_delete_own" on public.game_scores
  for delete to authenticated using (user_id = auth.uid());

commit;
