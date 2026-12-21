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
