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
