-- Replace fc_admin_get_dashboard_stats (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/admin/fc_admin_get_dashboard_stats.sql.
CREATE OR REPLACE FUNCTION public.fc_admin_get_dashboard_stats() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_now timestamptz := now();
  v_today date := (v_now at time zone 'utc')::date;
  v_result jsonb;
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'computed_at', v_now,
    'accounts_total', (select count(*) from auth.users),
    'accounts_new_7d', (select count(*) from auth.users where created_at >= v_now - interval '7 days'),
    'accounts_new_30d', (select count(*) from auth.users where created_at >= v_now - interval '30 days'),
    'accounts_deactivated', (select count(*) from public.deactivated_accounts),
    'learners_active_today', (
      select count(distinct s.owner_id) from public.study_sessions s
      where (s.started_at at time zone 'utc')::date = v_today and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    'learners_active_7d', (
      select count(distinct s.owner_id) from public.study_sessions s
      where s.started_at >= v_now - interval '7 days' and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    'learners_active_30d', (
      select count(distinct s.owner_id) from public.study_sessions s
      where s.started_at >= v_now - interval '30 days' and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    'decks_total', (select count(*) from public.decks),
    'cards_total', (select count(*) from public.cards),
    'cards_new_30d', (select count(*) from public.cards where created_at >= v_now - interval '30 days'),
    'sessions_30d', (select count(*) from public.study_sessions where started_at >= v_now - interval '30 days'),
    'device_errors_24h', (select count(*) from public.client_logs where level = 'error' and received_at >= v_now - interval '24 hours'),
    'device_warnings_24h', (select count(*) from public.client_logs where level = 'warn' and received_at >= v_now - interval '24 hours'),
    -- The work waiting for an admin (the dashboard's queue): questions sent for review, exams not yet published. System
    -- content only, like the editor lists the numbers lead to (a teacher's or a centre's own drafts are theirs, not the queue).
    'questions_in_review', (
      select count(*) from public.questions q
      join public.question_groups g on g.id = q.group_id and g.owner_user_id is null and g.owner_org_id is null
      where q.status = 'review'
    ),
    'exams_draft', (select count(*) from public.exams where status = 'draft' and owner_user_id is null and owner_org_id is null),
    -- Support conversations waiting for an answer (support-chat.md section 7.4).
    'support_waiting', (select count(*) from public.support_conversations where status = 'open'),
    -- One entry per day for the last 30 days (UTC), oldest first, zero where nothing happened.
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day,
        'sessions', coalesce(s.sessions, 0),
        'active_learners', coalesce(s.learners, 0),
        'new_cards', coalesce(c.new_cards, 0)
      ) order by d.day), '[]'::jsonb)
      from generate_series(v_today - 29, v_today, interval '1 day') as d(day)
      left join (
        select (started_at at time zone 'utc')::date as day, count(*) as sessions, count(distinct owner_id) as learners
        from public.study_sessions
        where started_at >= (v_today - 29)::timestamptz
        group by 1
      ) s on s.day = d.day::date
      left join (
        select (created_at at time zone 'utc')::date as day, count(*) as new_cards
        from public.cards
        where created_at >= (v_today - 29)::timestamptz
        group by 1
      ) c on c.day = d.day::date
    )
  ) into v_result;

  return v_result;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_get_dashboard_stats() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_get_dashboard_stats() TO authenticated;

comment on function public.fc_admin_get_dashboard_stats() is '
domain: admin
primary_entity: dashboard_stats
purpose: Get dashboard stats
reads: auth.users, deactivated_accounts, study_sessions, decks, cards, client_logs, questions, question_groups, exams
writes: none
access: authenticated
sync_impact: none
';
