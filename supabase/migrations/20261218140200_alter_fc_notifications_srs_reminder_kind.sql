-- Kind srs.review_reminder (category study, counts toward the badge, not actionable, not merged) and its own retention: the 30 newest
-- reminders per learner, outside the cap of 200 of the other kinds (M41, NTF-13, design section 3.7).
-- Rollback plan: restore the three bodies of 20261120102500 / their later migrations without the srs.review_reminder lines.

CREATE OR REPLACE FUNCTION public.fc_notifications_get_kind_info(p_kind text) RETURNS TABLE(category text, counts_badge boolean, actionable boolean, mandatory boolean, mergeable boolean)
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select v.category, v.counts_badge, v.actionable, v.mandatory, v.mergeable
  from (values
    ('class.invite', 'class', true, true, false, false),
    ('class.assignment_new', 'class', true, false, false, true),
    ('class.assignment_changed', 'class', true, false, false, false),
    ('class.assignment_due', 'class', true, false, false, true),
    ('class.attempt_pending', 'class', true, true, false, true),
    ('class.attempt_decided', 'class', true, false, false, false),
    ('class.removed', 'class', true, false, true, false),
    ('class.member_joined', 'class', false, false, false, true),
    ('class.invite_answered', 'class', false, false, false, true),
    ('class.attempt_submitted', 'class', false, false, false, true),
    ('class.result_ready', 'class', false, false, false, true),
    ('class.code_rotated', 'class', false, false, false, false),
    ('org.added', 'org', true, false, false, false),
    ('org.rights_changed', 'org', true, false, true, false),
    ('org.removed', 'org', true, false, true, false),
    ('org.copy_expiring', 'org', true, true, true, false),
    ('org.status_changed', 'org', true, false, true, false),
    ('org.teaching_suspended', 'org', true, false, true, false),
    ('org.owner_changed', 'org', true, false, false, false),
    ('org.teacher_left', 'org', true, true, false, true),
    ('exam.shared', 'exam', true, false, false, false),
    ('exam.share_revoked', 'exam', true, false, true, false),
    ('exam.unpublished', 'exam', false, false, false, false),
    ('wallet.adjusted', 'wallet', false, false, false, false),
    ('wallet.plan_bought', 'wallet', false, false, false, false),
    ('wallet.premium_expiring', 'wallet', true, false, false, true),
    ('account.role_changed', 'wallet', true, false, true, false),
    ('study.streak_risk', 'study', false, false, false, false),
    ('admin.queue', 'admin', false, false, false, true),
    ('support.reply', 'support', true, false, true, true),
    ('story.comment_hidden', 'story', true, false, true, false),
    ('story.new_chapter', 'story', true, false, false, true),
    ('story.comment_reply', 'story', true, false, false, true),
    ('srs.review_reminder', 'study', true, false, false, false)
  ) as v (kind, category, counts_badge, actionable, mandatory, mergeable)
  where v.kind = p_kind
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_get_kind_info(p_kind text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_get_kind_info(p_kind text) is '
domain: notifications
primary_entity: kind_info
purpose: Get kind info
reads: none
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_notifications_trim_notifications(p_recipient uuid, p_cap integer DEFAULT 200) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_excess integer;
  v_count integer;
  v_removed integer := 0;
begin
  -- Review reminders keep their own cap (the 30 newest, NTF-13) and never count toward the cap of the other kinds.
  select count(*) - p_cap into v_excess from public.notifications
   where recipient_id = p_recipient and kind <> 'srs.review_reminder';
  if v_excess > 0 then
    delete from public.notifications
     where id in (
       select id from public.notifications
        where recipient_id = p_recipient and kind <> 'srs.review_reminder' and read_at is not null and not actionable
        order by counts_badge, updated_at, id
        limit v_excess
     );
    get diagnostics v_count = row_count;
    v_removed := v_count;
  end if;
  delete from public.notifications
   where id in (
     select id from public.notifications
      where recipient_id = p_recipient and kind = 'srs.review_reminder'
      order by created_at desc, id desc
      offset 30
   );
  get diagnostics v_count = row_count;
  return v_removed + v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_trim_notifications(p_recipient uuid, p_cap integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_trim_notifications(p_recipient uuid, p_cap integer) is '
domain: notifications
primary_entity: notifications
purpose: Trim notifications
reads: notifications
writes: notifications
access: internal
sync_impact: notifications
';

CREATE OR REPLACE FUNCTION public.fc_notifications_purge_notifications(p_keep_read interval DEFAULT '30 days'::interval, p_cap integer DEFAULT 200) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_removed integer := 0;
  v_count integer;
  v_recipient uuid;
begin
  -- A row whose time ran out (an invitation) stops waiting for an action; it stays as history.
  update public.notifications set actionable = false, resolved_at = coalesce(resolved_at, expires_at)
   where actionable and expires_at is not null and expires_at < now();

  delete from public.notifications
   where read_at is not null and not actionable and read_at < now() - p_keep_read;
  get diagnostics v_count = row_count;
  v_removed := v_removed + v_count;

  for v_recipient in
    select recipient_id from public.notifications group by recipient_id
     having count(*) filter (where kind <> 'srs.review_reminder') > p_cap or count(*) filter (where kind = 'srs.review_reminder') > 30
  loop
    v_removed := v_removed + public.fc_notifications_trim_notifications(v_recipient, p_cap);
  end loop;
  return v_removed;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_purge_notifications(p_keep_read interval, p_cap integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_purge_notifications(p_keep_read interval, p_cap integer) is '
domain: notifications
primary_entity: notifications
purpose: Purge notifications
reads: notifications
writes: notifications
access: internal
sync_impact: notifications
';
