-- Harden privileges that Supabase's default grants left too broad on public.profiles.
-- RLS "profiles_update_own" only allows updating one's own row, but cannot restrict
-- columns; with the default table/column grants a signed-in user could set their own
-- role to 'admin' or change their status. Column privileges must enforce this.

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

-- Functions get default EXECUTE for anon/authenticated; keep only what the app needs.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.admin_update_user_role(uuid, text) from public, anon;
revoke all on function public.admin_set_user_status(uuid, text) from public, anon;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.admin_update_user_role(uuid, text) to authenticated;
grant execute on function public.admin_set_user_status(uuid, text) to authenticated;

-- Bootstrap admin only for a brand-new database (no profiles at all), rather than
-- whenever an admin row happens to be missing.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
  v_name text;
begin
  perform pg_advisory_xact_lock(736423);
  v_name := coalesce(nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''), split_part(coalesce(new.email, ''), '@', 1));
  if not exists (select 1 from public.profiles) then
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
