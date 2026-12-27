-- HIRZ (حِرْز) — Public leaderboard for the Data Guardian game.
-- game_scores stays owner-scoped. The leaderboard is exposed only through a
-- read-only SECURITY DEFINER function that returns each player's best run with
-- a display name — never user ids, emails, or raw score rows.

begin;

create index if not exists game_scores_leaderboard_idx
  on public.game_scores (game, score desc, best_combo desc, created_at asc);

create or replace function public.get_game_leaderboard(p_game text default 'data-guardian', p_limit integer default 10)
returns table (
  rank bigint,
  player_name text,
  score integer,
  best_combo integer,
  achieved_at timestamptz,
  is_me boolean,
  total_players bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with limits as (
    select greatest(1, least(coalesce(p_limit, 10), 50)) as max_rows
  ),
  best_runs as (
    select distinct on (gs.user_id)
      gs.user_id,
      gs.score,
      gs.best_combo,
      gs.created_at
    from public.game_scores gs
    join public.profiles p on p.id = gs.user_id
    where gs.game = p_game
      and p.status = 'active'
    order by gs.user_id, gs.score desc, gs.best_combo desc, gs.created_at asc
  ),
  ranked as (
    select
      rank() over (order by b.score desc, b.best_combo desc) as player_rank,
      row_number() over (order by b.score desc, b.best_combo desc, b.created_at asc, b.user_id) as row_num,
      count(*) over () as total_players,
      b.user_id,
      b.score,
      b.best_combo,
      b.created_at
    from best_runs b
  ),
  visible as (
    select r.*
    from ranked r, limits l
    where r.row_num <= l.max_rows
       or r.user_id = auth.uid()
  )
  select
    v.player_rank as rank,
    left(coalesce(nullif(btrim(p.display_name), ''), 'بطل مجهول'), 40) as player_name,
    v.score,
    v.best_combo,
    v.created_at as achieved_at,
    coalesce(v.user_id = auth.uid(), false) as is_me,
    v.total_players
  from visible v
  join public.profiles p on p.id = v.user_id
  order by v.row_num;
$$;

revoke all on function public.get_game_leaderboard(text, integer) from public;
grant execute on function public.get_game_leaderboard(text, integer) to anon, authenticated, service_role;

commit;
