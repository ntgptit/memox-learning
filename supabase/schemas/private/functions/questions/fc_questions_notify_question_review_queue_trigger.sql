CREATE OR REPLACE FUNCTION private.fc_questions_notify_question_review_queue_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_admin uuid;
  v_pending integer;
begin
  if new.status is not distinct from old.status then
    return null;
  end if;
  if not exists (select 1 from public.question_groups g where g.id = new.group_id and g.owner_user_id is null and g.owner_org_id is null) then
    return null;
  end if;
  select count(*) into v_pending from public.questions q
  join public.question_groups g on g.id = q.group_id and g.owner_user_id is null and g.owner_org_id is null
  where q.status = 'review';
  if new.status = 'review' then
    for v_admin in select distinct r.user_id from public.user_roles r
                   join public.role_permissions rp on rp.role_code = r.role_code and rp.permission_code = 'exams.publish'
    loop
      perform public.fc_notifications_create_notification(v_admin, 'admin.queue', jsonb_build_object('queue', 'questions_in_review', 'pending', v_pending),
        null, null, 'queue:questions_in_review');
    end loop;
    return null;
  end if;
  if old.status = 'review' then
    update public.notifications set payload = jsonb_set(payload, '{pending}', to_jsonb(v_pending))
     where dedupe_key = 'queue:questions_in_review' and read_at is null;
  end if;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_questions_notify_question_review_queue_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_questions_notify_question_review_queue_trigger() is '
domain: questions
primary_entity: question_review_queue
purpose: Trigger: notify question review queue
reads: question_groups, questions, user_roles
writes: notifications
access: trigger
sync_impact: notifications
';
