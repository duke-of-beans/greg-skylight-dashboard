-- Applied to Supabase zdmxqzkqutizehynqojk as migration greg_install_approved_list on 2026-12-02 (order wo-20261202-3e42f019).
-- Apps David approved through the install gate (greg-kiosk InstallGate + db/2026-12-02_install_gate.sql), so the kiosk
-- page can give each one a tile on its own. David: "make it so apps i approve through greglite automatically go to his
-- homescreen adding a tile".
create or replace function public.greg_install_approved(p_person text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('package', x.package, 'app_name', x.app_name) order by x.answered_at), '[]'::jsonb)
  from (
    select distinct on (r.package) r.package, r.app_name, a.answered_at
    from public.greg_install_requests r
    join portfolio.greg_asks a on a.id = r.ask_id
    where r.person = lower(trim(coalesce(p_person, ''))) and a.status = 'allowed'
    order by r.package, a.answered_at desc
  ) x
$$;
revoke all on function public.greg_install_approved(text) from public;
grant execute on function public.greg_install_approved(text) to anon, authenticated, service_role;
