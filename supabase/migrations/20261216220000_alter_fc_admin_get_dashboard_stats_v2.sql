-- ADM-101 (D2, admin-studio-and-client-polish-wbs.md): the admin dashboard read grows in place, every earlier key kept.
-- Adds the week-before counts for the change against last week (accounts_new_prev_7d, learners_active_prev_7d, sessions_7d,
-- sessions_prev_7d), the 7-day activity of exams and books (exam_attempts_7d/prev, ebook_reads_7d/prev), the rest of the
-- admin's queue on system content (comments_reported, exam_reports_open, ebooks_draft, media_draft) and recent_items, the six
-- system exams, books, curated decks and stories edited last. Read only; no table, policy or sync change.
-- Rollback plan: re-run the body of fc_admin_get_dashboard_stats from migration 20261213140100_alter_fc_admin_permission_gates.sql.

CREATE OR REPLACE FUNCTION public.fc_admin_get_dashboard_stats() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_now timestamptz := now();
  v_today date := (v_now at time zone 'utc')::date;
  v_week_start timestamptz := v_now - interval '7 days';
  v_prev_week_start timestamptz := v_now - interval '14 days';
  v_result jsonb;
begin
  if not (select public.fc_accounts_check_permission('dashboard.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'computed_at', v_now,
    'accounts_total', (select count(*) from auth.users),
    'accounts_new_7d', (select count(*) from auth.users where created_at >= v_week_start),
    'accounts_new_prev_7d', (select count(*) from auth.users where created_at >= v_prev_week_start and created_at < v_week_start),
    'accounts_new_30d', (select count(*) from auth.users where created_at >= v_now - interval '30 days'),
    'accounts_deactivated', (select count(*) from public.deactivated_accounts),
    'learners_active_today', (
      select count(distinct s.owner_id) from public.study_sessions s
      where (s.started_at at time zone 'utc')::date = v_today and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    'learners_active_7d', (
      select count(distinct s.owner_id) from public.study_sessions s
      where s.started_at >= v_week_start and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    -- The week before the last 7 days, [now - 14 days, now - 7 days), for the dashboard's change against last week.
    'learners_active_prev_7d', (
      select count(distinct s.owner_id) from public.study_sessions s
      where s.started_at >= v_prev_week_start and s.started_at < v_week_start
        and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    'learners_active_30d', (
      select count(distinct s.owner_id) from public.study_sessions s
      where s.started_at >= v_now - interval '30 days' and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    'decks_total', (select count(*) from public.decks),
    'cards_total', (select count(*) from public.cards),
    'cards_new_30d', (select count(*) from public.cards where created_at >= v_now - interval '30 days'),
    'sessions_7d', (select count(*) from public.study_sessions where started_at >= v_week_start),
    'sessions_prev_7d', (select count(*) from public.study_sessions where started_at >= v_prev_week_start and started_at < v_week_start),
    'sessions_30d', (select count(*) from public.study_sessions where started_at >= v_now - interval '30 days'),
    -- Exam attempts started by learners (an editor's trial run of an exam is not a learner's attempt).
    'exam_attempts_7d', (select count(*) from public.exam_attempts where not trial and started_at >= v_week_start),
    'exam_attempts_prev_7d', (select count(*) from public.exam_attempts where not trial and started_at >= v_prev_week_start and started_at < v_week_start),
    -- Books read: one per learner and book with a chapter read in the window.
    'ebook_reads_7d', (
      select count(*) from (
        select distinct p.user_id, p.ebook_id from public.user_ebook_chapter_progress p where p.read_at >= v_week_start
      ) r
    ),
    'ebook_reads_prev_7d', (
      select count(*) from (
        select distinct p.user_id, p.ebook_id from public.user_ebook_chapter_progress p
        where p.read_at >= v_prev_week_start and p.read_at < v_week_start
      ) r
    ),
    'device_errors_24h', (select count(*) from public.client_logs where level = 'error' and received_at >= v_now - interval '24 hours'),
    'device_warnings_24h', (select count(*) from public.client_logs where level = 'warn' and received_at >= v_now - interval '24 hours'),
    -- The work waiting for an admin (the dashboard's queue): questions sent for review, exams not yet published. System
    -- content only, like the editor lists the numbers lead to (a teacher's or a centre's own drafts are theirs, not the queue).
    'questions_in_review', (
      select count(*) from public.questions q
      join public.question_groups g on g.id = q.group_id and g.owner_user_id is null and g.owner_org_id is null
      where q.status = 'review'
    ),
    'exams_draft', (select count(*) from public.exams where status = 'draft' and deleted_at is null and owner_user_id is null and owner_org_id is null),
    -- Support conversations waiting for an answer (support-chat.md section 7.4).
    'support_waiting', (select count(*) from public.support_conversations where status = 'open'),
    -- Comments in the moderation queue (fc_stories_list_comment_reports): shown or auto-hidden, with at least one open report.
    'comments_reported', (
      select count(*) from public.story_comments c
      where c.status in ('visible', 'auto_hidden')
        and exists (select 1 from public.story_comment_reports r where r.comment_id = c.id and r.resolved_at is null)
    ),
    -- Open learner reports on a question of a system exam (a teacher's or a centre's exam is theirs to answer).
    'exam_reports_open', (
      select count(*) from public.exam_question_reports r
      join public.exams e on e.id = r.exam_id and e.owner_user_id is null and e.owner_org_id is null and e.deleted_at is null
      where r.status = 'open'
    ),
    -- Books with work not yet published: the book is a draft, or one of its chapters is.
    'ebooks_draft', (
      select count(*) from public.ebooks b
      where b.deleted_at is null
        and (b.status = 'draft'
             or exists (select 1 from public.ebook_chapters c where c.ebook_id = b.id and c.deleted_at is null and c.status = 'draft'))
    ),
    -- System media uploaded but not published (personal media is never published, so it is not the admin's work).
    'media_draft', (select count(*) from public.media_assets where status = 'draft' and owner_user_id is null and owner_org_id is null),
    -- The six system items edited last, across exams, books, curated decks and stories: where an editor picks up work.
    'recent_items', (
      select coalesce(jsonb_agg(jsonb_build_object('kind', i.kind, 'id', i.id, 'title', i.title, 'status', i.status, 'updated_at', i.updated_at)
                                order by i.updated_at desc, i.kind, i.id), '[]'::jsonb)
      from (
        select u.kind, u.id, u.title, u.status, u.updated_at
        from (
          select 'exam'::text as kind, e.id, e.title, e.status, e.updated_at from public.exams e
          where e.deleted_at is null and e.owner_user_id is null and e.owner_org_id is null
          union all
          select 'ebook', b.id, b.title, b.status, b.updated_at from public.ebooks b where b.deleted_at is null
          union all
          select 'curated_deck', d.id, coalesce(nullif(btrim(d.first_name), ''), d.second_name), d.status, d.updated_at from public.curated_decks d
          union all
          select 'story', s.id, s.title, s.status, s.updated_at from public.stories s where s.deleted_at is null
        ) u
        order by u.updated_at desc, u.kind, u.id
        limit 6
      ) i
    ),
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
reads: auth.users, deactivated_accounts, study_sessions, decks, cards, client_logs, questions, question_groups, exams, support_conversations, story_comments, story_comment_reports, exam_question_reports, exam_attempts, ebooks, ebook_chapters, user_ebook_chapter_progress, media_assets, curated_decks, stories
writes: none
access: authenticated
sync_impact: none
';
