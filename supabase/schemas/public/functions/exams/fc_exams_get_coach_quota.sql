CREATE OR REPLACE FUNCTION public.fc_exams_get_coach_quota() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_premium boolean;
  v_coach integer;
  v_writing integer;
  v_coach_limit constant integer := 3;
  v_writing_limit constant integer := 1;
begin
  perform public.fc_accounts_assert_signed_in();
  select coalesce(p.is_premium, false) into v_premium from public.fc_wallet_get_premium_state(v_user) p;
  select count(*) filter (where u.feature = 'coach'), count(*) filter (where u.feature = 'writing')
  into v_coach, v_writing
  from public.exam_coach_usage u
  where u.user_id = v_user and u.created_at > now() - interval '7 days';
  return jsonb_build_object(
    'isPremium', coalesce(v_premium, false),
    'coachWeeklyLimit', v_coach_limit,
    'writingWeeklyLimit', v_writing_limit,
    'coachUsed', v_coach,
    'writingUsed', v_writing,
    'coachRemaining', case when coalesce(v_premium, false) then null else greatest(v_coach_limit - v_coach, 0) end,
    'writingRemaining', case when coalesce(v_premium, false) then null else greatest(v_writing_limit - v_writing, 0) end
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_coach_quota() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_coach_quota() TO authenticated;

comment on function public.fc_exams_get_coach_quota() is '
domain: exams
primary_entity: coach_quota
purpose: Get the weekly AI coach and writing feedback quota of the signed-in learner
reads: exam_coach_usage, coin_wallets, premium_entitlements
writes: none
access: authenticated
sync_impact: none
';
