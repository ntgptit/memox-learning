-- Support chat §7.5 (SUP-19): kind support.new_message for support agents (admin group, badge, actionable, not mandatory, mergeable).
-- Rollback plan: re-apply the function body of 20261218140100_create_fc_srs_reminder_routines.sql (without this kind).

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
    ('support.new_message', 'admin', true, true, false, true),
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
