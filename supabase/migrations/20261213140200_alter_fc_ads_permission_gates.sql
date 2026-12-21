-- P5 5a-2: the gates of the ads routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_ads_list_ad_config, fc_ads_save_ad_account, fc_ads_save_ad_placement, fc_ads_save_ad_unit.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_ads_list_ad_config() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('ads.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'placements', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'code', pl.code, 'kind', pl.kind, 'enabled', pl.enabled, 'starts_at', pl.starts_at, 'ends_at', pl.ends_at,
        'units', (select coalesce(jsonb_object_agg(u.platform, u.unit_id), '{}'::jsonb) from public.ad_units u where u.placement_code = pl.code)
      ) order by pl.code), '[]'::jsonb)
      from public.ad_placements pl
    ),
    'accounts', (select coalesce(jsonb_object_agg(a.platform, a.account_id), '{}'::jsonb) from public.ad_accounts a)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ads_list_ad_config() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ads_list_ad_config() TO authenticated;

comment on function public.fc_ads_list_ad_config() is '
domain: ads
primary_entity: ad_config
purpose: List ad config
reads: ad_units, ad_placements, ad_accounts
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_ads_save_ad_account(p_platform text, p_account_id text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  v_id text := nullif(btrim(coalesce(p_account_id, '')), '');
  v_old text;
begin
  if not (select public.fc_accounts_check_permission('ads.accounts.manage')) then
    raise exception 'super admin role required' using errcode = '42501';
  end if;
  if p_platform is null or p_platform not in ('web', 'android', 'ios') then
    raise exception 'the platform is web, android or ios' using errcode = '22023';
  end if;
  if v_id is not null and (char_length(v_id) > 128 or v_id !~ '^[A-Za-z0-9_/~:.-]+$') then
    raise exception 'the account id has characters an ad account id never has' using errcode = '22023';
  end if;
  select a.account_id into v_old from public.ad_accounts a where a.platform = p_platform for update;
  if v_old is not distinct from v_id then
    return;
  end if;
  if v_id is null then
    delete from public.ad_accounts where platform = p_platform;
  else
    insert into public.ad_accounts (platform, account_id, updated_by) values (p_platform, v_id, (select auth.uid()))
    on conflict (platform) do update set account_id = excluded.account_id, updated_at = now(), updated_by = excluded.updated_by;
  end if;
  perform public.fc_admin_write_audit(
    'ads.unit_changed', 'ad_account', p_platform,
    jsonb_build_object('account_id', v_old), jsonb_build_object('account_id', v_id)
  );
end;
$_$;

REVOKE ALL ON FUNCTION public.fc_ads_save_ad_account(p_platform text, p_account_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ads_save_ad_account(p_platform text, p_account_id text) TO authenticated;

comment on function public.fc_ads_save_ad_account(p_platform text, p_account_id text) is '
domain: ads
primary_entity: ad_account
purpose: Save ad account
reads: ad_accounts
writes: ad_accounts
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_ads_save_ad_placement(p_code text, p_enabled boolean, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.ad_placements;
begin
  if not (select public.fc_accounts_check_permission('ads.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_enabled is null then
    raise exception 'enabled is required' using errcode = '22023';
  end if;
  if p_starts_at is not null and p_ends_at is not null and p_ends_at <= p_starts_at then
    raise exception 'the end must be after the start' using errcode = '22023';
  end if;
  select * into v_old from public.ad_placements where code = p_code for update;
  if not found then
    raise exception 'unknown placement %', p_code using errcode = '23503';
  end if;
  if v_old.enabled = p_enabled and v_old.starts_at is not distinct from p_starts_at and v_old.ends_at is not distinct from p_ends_at then
    return;
  end if;
  update public.ad_placements
    set enabled = p_enabled, starts_at = p_starts_at, ends_at = p_ends_at, updated_at = now(), updated_by = (select auth.uid())
    where code = p_code;
  perform public.fc_admin_write_audit(
    'ads.placement_changed', 'ad_placement', p_code,
    jsonb_build_object('enabled', v_old.enabled, 'starts_at', v_old.starts_at, 'ends_at', v_old.ends_at),
    jsonb_build_object('enabled', p_enabled, 'starts_at', p_starts_at, 'ends_at', p_ends_at)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ads_save_ad_placement(p_code text, p_enabled boolean, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ads_save_ad_placement(p_code text, p_enabled boolean, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone) TO authenticated;

comment on function public.fc_ads_save_ad_placement(p_code text, p_enabled boolean, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone) is '
domain: ads
primary_entity: ad_placement
purpose: Save ad placement
reads: ad_placements
writes: ad_placements
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_ads_save_ad_unit(p_placement text, p_platform text, p_unit_id text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  v_id text := nullif(btrim(coalesce(p_unit_id, '')), '');
  v_old text;
begin
  if not (select public.fc_accounts_check_permission('ads.accounts.manage')) then
    raise exception 'super admin role required' using errcode = '42501';
  end if;
  if p_platform is null or p_platform not in ('web', 'android', 'ios') then
    raise exception 'the platform is web, android or ios' using errcode = '22023';
  end if;
  if v_id is not null and (char_length(v_id) > 128 or v_id !~ '^[A-Za-z0-9_/~:.-]+$') then
    raise exception 'the unit id has characters an ad unit id never has' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ad_placements where code = p_placement) then
    raise exception 'unknown placement %', p_placement using errcode = '23503';
  end if;
  select u.unit_id into v_old from public.ad_units u where u.placement_code = p_placement and u.platform = p_platform for update;
  if v_old is not distinct from v_id then
    return;
  end if;
  if v_id is null then
    delete from public.ad_units where placement_code = p_placement and platform = p_platform;
  else
    insert into public.ad_units (placement_code, platform, unit_id, updated_by)
    values (p_placement, p_platform, v_id, (select auth.uid()))
    on conflict (placement_code, platform) do update set unit_id = excluded.unit_id, updated_at = now(), updated_by = excluded.updated_by;
  end if;
  perform public.fc_admin_write_audit(
    'ads.unit_changed', 'ad_unit', p_placement || ':' || p_platform,
    jsonb_build_object('unit_id', v_old), jsonb_build_object('unit_id', v_id)
  );
end;
$_$;

REVOKE ALL ON FUNCTION public.fc_ads_save_ad_unit(p_placement text, p_platform text, p_unit_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ads_save_ad_unit(p_placement text, p_platform text, p_unit_id text) TO authenticated;

comment on function public.fc_ads_save_ad_unit(p_placement text, p_platform text, p_unit_id text) is '
domain: ads
primary_entity: ad_unit
purpose: Save ad unit
reads: ad_placements, ad_units
writes: ad_units
access: authenticated
sync_impact: none
';
