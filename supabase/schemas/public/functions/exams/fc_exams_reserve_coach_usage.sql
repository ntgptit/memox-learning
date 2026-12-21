CREATE OR REPLACE FUNCTION public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_limit integer;
  v_premium boolean;
  v_used integer;
  v_usage_id uuid;
begin
  if p_user_id is null then
    raise exception 'unknown user' using errcode = '22023';
  end if;
  v_limit := case p_feature when 'coach' then 3 when 'writing' then 1 end;
  if v_limit is null then
    raise exception 'the feature is coach or writing' using errcode = '22023';
  end if;
  if p_ref_id is not null and char_length(p_ref_id) > 128 then
    raise exception 'the reference holds at most 128 characters' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('exam_coach:' || p_user_id::text || ':' || p_feature));
  select coalesce(p.is_premium, false) into v_premium from public.fc_wallet_get_premium_state(p_user_id) p;
  v_premium := coalesce(v_premium, false);
  select count(*) into v_used
  from public.exam_coach_usage u
  where u.user_id = p_user_id and u.feature = p_feature and u.created_at > now() - interval '7 days';
  if p_ref_id is not null and exists (
    select 1 from public.exam_coach_usage u
    where u.user_id = p_user_id and u.feature = p_feature and u.ref_id = p_ref_id and u.created_at > now() - interval '60 seconds'
  ) then
    return jsonb_build_object(
      'allowed', false, 'duplicate', true, 'usageId', null, 'used', v_used, 'limit', v_limit,
      'remaining', case when v_premium then null else greatest(0, v_limit - v_used) end, 'isPremium', v_premium
    );
  end if;
  if not v_premium and v_used >= v_limit then
    return jsonb_build_object('allowed', false, 'duplicate', false, 'usageId', null, 'used', v_used, 'limit', v_limit, 'remaining', 0, 'isPremium', false);
  end if;
  insert into public.exam_coach_usage (user_id, feature, ref_id)
  values (p_user_id, p_feature, p_ref_id)
  returning id into v_usage_id;
  v_used := v_used + 1;
  return jsonb_build_object(
    'allowed', true, 'duplicate', false, 'usageId', v_usage_id, 'used', v_used, 'limit', v_limit,
    'remaining', case when v_premium then null else greatest(0, v_limit - v_used) end, 'isPremium', v_premium
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) TO service_role;

comment on function public.fc_exams_reserve_coach_usage(p_user_id uuid, p_feature text, p_ref_id text) is '
domain: exams
primary_entity: coach_usage
purpose: Reserve one AI coach explanation or AI writing feedback of a learner against the free weekly limit, under a lock per learner and feature, before the model is called; returns the used, limit and remaining counts read under that lock, and refuses as a duplicate (spending nothing) a second use of the same reference within 60 seconds
reads: coin_wallets, premium_entitlements, exam_coach_usage
writes: exam_coach_usage
access: service_role
sync_impact: none
';
