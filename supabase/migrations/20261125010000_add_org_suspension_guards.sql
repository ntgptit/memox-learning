-- WBS-EDU-BE-022 (docs/product/features/edu-platform.md E24, E38, ORG-04, AC-15, AC-27, AC-29): a suspended organization is read-only, and the owner
-- suspends or restores one teacher's teaching.
--   * organizations: fc_organizations_check_org_active / _assert_org_active; fc_organizations_set_org_member_status (owner, audited);
--     add_org_teacher, set_org_member_rights, remove_org_member refuse a suspended organization.
--   * classes: the write gate fc_classes_get_class_for_write, fc_classes_set_class_archived and both join RPCs refuse a class of a suspended organization.
--   * attempts: a registration made while suspended gets the note org_suspended (personal); an attempt never registered is pending_verification
--     with the same note; one registered before the suspension still counts (AC-29). A teacher's decision on a pending attempt is a write: refused.
-- Not here: the exam_version_access rows (section 5.7) and org-owned exam writes do not exist yet (WBS-EDU-BE-021).
-- Rollback: restore the previous bodies of the replaced routines (20261120102000_create_classes_functions.sql, 20261120102300_create_exams_functions.sql,
-- 20261120102600_create_organizations_functions.sql), drop the three new routines, and put back the old note check without org_suspended.

ALTER TABLE public.exam_attempt_registrations DROP CONSTRAINT exam_attempt_registrations_note_check;
ALTER TABLE public.exam_attempt_registrations ADD CONSTRAINT exam_attempt_registrations_note_check
    CHECK ((note = ANY (ARRAY['revoked'::text, 'class_archived'::text, 'left_class'::text, 'not_open'::text, 'removed_from_targets'::text, 'org_suspended'::text])));

CREATE OR REPLACE FUNCTION public.fc_organizations_check_org_active(p_org uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select o.status = 'active' from public.organizations o where o.id = p_org), false)
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_check_org_active(p_org uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_check_org_active(p_org uuid) is '
domain: organizations
primary_entity: org_active
purpose: Check that an organization is active, not suspended (E24)
reads: organizations
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_assert_org_active(p_org uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_organizations_check_org_active(p_org) then
    raise exception 'the organization is suspended' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_assert_org_active(p_org uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_assert_org_active(p_org uuid) is '
domain: organizations
primary_entity: org_active
purpose: Refuse a write of a suspended organization (E24)
reads: organizations
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_set_org_member_status(p_org uuid, p_user uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old text;
begin
  perform public.fc_organizations_assert_org_owner(p_org);
  perform public.fc_organizations_assert_org_active(p_org);
  if p_status is null or p_status not in ('active', 'suspended') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  select m.status into v_old from public.org_members m where m.org_id = p_org and m.user_id = p_user and m.role = 'teacher' for update;
  if not found then
    raise exception 'unknown teacher of the organization' using errcode = '22023';
  end if;
  if v_old = p_status then
    return;
  end if;
  update public.org_members
  set status = p_status,
      suspended_at = case when p_status = 'suspended' then now() end,
      suspended_by = case when p_status = 'suspended' then (select auth.uid()) end
  where org_id = p_org and user_id = p_user;
  perform public.fc_admin_write_audit(case p_status when 'suspended' then 'org.teaching_suspended' else 'org.teaching_restored' end,
    'org_member', p_user::text, jsonb_build_object('org_id', p_org, 'status', v_old), jsonb_build_object('org_id', p_org, 'status', p_status));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_set_org_member_status(p_org uuid, p_user uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_set_org_member_status(p_org uuid, p_user uuid, p_status text) TO authenticated;

comment on function public.fc_organizations_set_org_member_status(p_org uuid, p_user uuid, p_status text) is '
domain: organizations
primary_entity: org_member_status
purpose: The owner suspends or restores a teacher''s teaching in the organization (E38, ORG-04), audited
reads: org_members, organizations
writes: org_members, admin_audit_logs
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_add_org_teacher(p_org uuid, p_email text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
begin
  perform public.fc_organizations_assert_org_owner(p_org);
  perform public.fc_organizations_assert_org_active(p_org);
  select id into v_user from auth.users where lower(email::text) = lower(btrim(coalesce(p_email, '')));
  if v_user is null then
    raise exception 'no account with this e-mail' using errcode = '22023';
  end if;
  insert into public.org_members (org_id, user_id, role) values (p_org, v_user, 'teacher') on conflict (org_id, user_id) do nothing;
  return v_user;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_add_org_teacher(p_org uuid, p_email text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_add_org_teacher(p_org uuid, p_email text) TO authenticated;

comment on function public.fc_organizations_add_org_teacher(p_org uuid, p_email text) is '
domain: organizations
primary_entity: org_teacher
purpose: Add org teacher
reads: auth.users
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_set_org_member_rights(p_org uuid, p_user uuid, p_library_view boolean, p_library_create boolean, p_library_edit boolean, p_library_delete boolean, p_class_create boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_organizations_assert_org_owner(p_org);
  perform public.fc_organizations_assert_org_active(p_org);
  update public.org_members
  set library_view = p_library_view or p_library_create or p_library_edit or p_library_delete,
      library_create = p_library_create, library_edit = p_library_edit, library_delete = p_library_delete, class_create = p_class_create
  where org_id = p_org and user_id = p_user and role = 'teacher';
  if not found then
    raise exception 'unknown teacher of the organization' using errcode = '22023';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_set_org_member_rights(p_org uuid, p_user uuid, p_library_view boolean, p_library_create boolean, p_library_edit boolean, p_library_delete boolean, p_class_create boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_set_org_member_rights(p_org uuid, p_user uuid, p_library_view boolean, p_library_create boolean, p_library_edit boolean, p_library_delete boolean, p_class_create boolean) TO authenticated;

comment on function public.fc_organizations_set_org_member_rights(p_org uuid, p_user uuid, p_library_view boolean, p_library_create boolean, p_library_edit boolean, p_library_delete boolean, p_class_create boolean) is '
domain: organizations
primary_entity: org_member_rights
purpose: Set org member rights
reads: none
writes: org_members
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_organizations_remove_org_member(p_org uuid, p_user uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_organizations_assert_org_owner(p_org);
  perform public.fc_organizations_assert_org_active(p_org);
  perform public.fc_organizations_end_org_membership(p_org, p_user, 'removed by the owner');
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_remove_org_member(p_org uuid, p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_remove_org_member(p_org uuid, p_user uuid) TO authenticated;

comment on function public.fc_organizations_remove_org_member(p_org uuid, p_user uuid) is '
domain: organizations
primary_entity: org_member
purpose: Remove org member
reads: none
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_get_class_for_write(p_class uuid, p_need text) RETURNS public.classes
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_class from public.classes where id = p_class;
  if not found or not (case p_need when 'manage' then public.fc_classes_check_manage_class(p_class) else public.fc_classes_check_class_teacher(p_class) end) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  if v_class.archived_at is not null then
    raise exception 'the class is archived' using errcode = '23514';
  end if;
  if v_class.owner_org_id is not null then
    perform public.fc_organizations_assert_org_active(v_class.owner_org_id);
  end if;
  return v_class;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_class_for_write(p_class uuid, p_need text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_class_for_write(p_class uuid, p_need text) is '
domain: classes
primary_entity: class_for_write
purpose: Get class for write
reads: classes
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_set_class_archived(p_class uuid, p_archived boolean) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
  v_org uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  if not public.fc_classes_check_manage_class(p_class) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  select c.owner_org_id into v_org from public.classes c where c.id = p_class;
  if v_org is not null then
    perform public.fc_organizations_assert_org_active(v_org);
  end if;
  update public.classes
  set archived_at = case when p_archived then coalesce(archived_at, now()) end, updated_at = now()
  where id = p_class
  returning * into v_class;
  return public.fc_classes_get_teacher_payload(v_class);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_set_class_archived(p_class uuid, p_archived boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_set_class_archived(p_class uuid, p_archived boolean) TO authenticated;

comment on function public.fc_classes_set_class_archived(p_class uuid, p_archived boolean) is '
domain: classes
primary_entity: class_archived
purpose: Set class archived
reads: none
writes: classes
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_join_class_by_code(p_code text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_class public.classes;
  v_member public.class_members;
begin
  perform public.fc_accounts_assert_signed_in();
  if not exists (select 1 from public.user_profiles where user_id = v_user) then
    raise exception 'set a display name before joining a class' using errcode = '23502';
  end if;
  select * into v_class from public.classes
  where join_code = upper(btrim(coalesce(p_code, ''))) and join_code_enabled and archived_at is null
  for update;
  if not found then
    raise exception 'no class with this code' using errcode = 'P0002';
  end if;
  if v_class.owner_org_id is not null then
    perform public.fc_organizations_assert_org_active(v_class.owner_org_id);
  end if;
  select * into v_member from public.class_members where class_id = v_class.id and user_id = v_user for update;
  if found and v_member.role = 'teacher' then
    raise exception 'a teacher of the class cannot join it as a student' using errcode = '23514';
  end if;
  if found and v_member.left_at is null then
    return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', true);
  end if;
  insert into public.class_members (class_id, user_id, role) values (v_class.id, v_user, 'student')
  on conflict (class_id, user_id) do update set left_at = null, joined_at = now();
  insert into public.class_member_periods (class_id, user_id, role, joined_via) values (v_class.id, v_user, 'student', 'code');
  return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', false);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_join_class_by_code(p_code text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_join_class_by_code(p_code text) TO authenticated;

comment on function public.fc_classes_join_class_by_code(p_code text) is '
domain: classes
primary_entity: class_by_code
purpose: Join class by code
reads: user_profiles, classes, class_members
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_join_class_by_token(p_token text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_invite public.class_invites;
  v_class public.classes;
  v_member public.class_members;
  v_used_before boolean;
begin
  perform public.fc_accounts_assert_signed_in();
  if not exists (select 1 from public.user_profiles where user_id = v_user) then
    raise exception 'set a display name before joining a class' using errcode = '23502';
  end if;
  -- The invite row is the lock: two new people at the last place wait for each other.
  select * into v_invite from public.class_invites
  where token_hash = public.fc_classes_hash_invite_token(btrim(coalesce(p_token, ''))) and kind = 'link'
  for update;
  if not found or v_invite.revoked_at is not null or v_invite.expires_at <= now() then
    raise exception 'no class with this link' using errcode = 'P0002';
  end if;
  select * into v_class from public.classes where id = v_invite.class_id;
  if v_class.archived_at is not null then
    raise exception 'no class with this link' using errcode = 'P0002';
  end if;
  if v_class.owner_org_id is not null then
    perform public.fc_organizations_assert_org_active(v_class.owner_org_id);
  end if;
  select * into v_member from public.class_members where class_id = v_class.id and user_id = v_user for update;
  if found and v_member.role = 'teacher' then
    raise exception 'a teacher of the class cannot join it as a student' using errcode = '23514';
  end if;
  if found and v_member.left_at is null then
    return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', true);
  end if;
  v_used_before := exists (select 1 from public.class_invite_uses where invite_id = v_invite.id and user_id = v_user);
  if not v_used_before and v_invite.max_uses is not null and v_invite.used_count >= v_invite.max_uses then
    raise exception 'this invite link is full' using errcode = '53400';
  end if;
  insert into public.class_members (class_id, user_id, role) values (v_class.id, v_user, 'student')
  on conflict (class_id, user_id) do update set left_at = null, joined_at = now();
  insert into public.class_member_periods (class_id, user_id, role, joined_via) values (v_class.id, v_user, 'student', 'link');
  insert into public.class_invite_uses (invite_id, user_id) values (v_invite.id, v_user);
  if not v_used_before then
    update public.class_invites set used_count = used_count + 1 where id = v_invite.id;
  end if;
  return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', false);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_join_class_by_token(p_token text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_join_class_by_token(p_token text) TO authenticated;

comment on function public.fc_classes_join_class_by_token(p_token text) is '
domain: classes
primary_entity: class_by_token
purpose: Join class by token
reads: user_profiles, class_invites, classes, class_members, class_invite_uses
writes: class_invites
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_register_assignment_attempt(p_attempt uuid, p_assignment uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_registration public.exam_attempt_registrations;
  v_assignment public.class_assignments;
  v_class public.classes;
  v_period public.class_member_periods;
  v_owner uuid;
  v_note text;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_attempt is null or p_assignment is null then
    raise exception 'an attempt id and an assignment id are needed' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'exam_assignment_slot', p_assignment, v_user), 0));

  select x.user_id into v_owner from public.exam_attempts x where x.id = p_attempt;
  if found then
    if v_owner <> v_user then
      raise exception 'not your attempt' using errcode = '42501';
    end if;
    raise exception 'the attempt was already received' using errcode = '23514';
  end if;

  select * into v_registration from public.exam_attempt_registrations r where r.attempt_id = p_attempt;
  if found then
    if v_registration.user_id <> v_user then
      raise exception 'not your attempt' using errcode = '42501';
    end if;
    if v_registration.assignment_id <> p_assignment then
      raise exception 'the attempt is registered for another assignment' using errcode = '23514';
    end if;
    return jsonb_build_object('attempt_id', v_registration.attempt_id, 'assignment_id', v_registration.assignment_id,
      'registered_at', v_registration.registered_at, 'note', v_registration.note);
  end if;

  -- A revoke, an archive, a leave or a change of the targets either waits for this registration or is seen by it.
  select * into v_assignment from public.class_assignments a where a.id = p_assignment for share;
  if found then
    select * into v_class from public.classes c where c.id = v_assignment.class_id for share;
    select p.* into v_period
    from public.class_member_periods p
    where p.class_id = v_assignment.class_id and p.user_id = v_user and public.fc_classes_get_assignment_period_grants(v_assignment, p)
    order by p.left_at is null desc, p.joined_at desc
    limit 1
    for share;
  end if;
  if v_assignment.id is null or v_period.id is null then
    raise exception 'no such assignment' using errcode = 'P0002';
  end if;

  v_note := case
    when v_assignment.revoked_at is not null then 'revoked'
    when v_class.archived_at is not null then 'class_archived'
    when v_class.owner_org_id is not null and not public.fc_organizations_check_org_active(v_class.owner_org_id) then 'org_suspended'
    when v_period.left_at is not null then 'left_class'
    when not public.fc_classes_check_assignment_target_open(v_assignment, v_user) then 'removed_from_targets'
    when v_assignment.opens_at > clock_timestamp() then 'not_open'
  end;
  insert into public.exam_attempt_registrations (attempt_id, assignment_id, user_id, registered_at, note)
  values (p_attempt, p_assignment, v_user, clock_timestamp(), v_note)
  returning * into v_registration;
  return jsonb_build_object('attempt_id', v_registration.attempt_id, 'assignment_id', v_registration.assignment_id,
    'registered_at', v_registration.registered_at, 'note', v_registration.note);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_register_assignment_attempt(p_attempt uuid, p_assignment uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_register_assignment_attempt(p_attempt uuid, p_assignment uuid) TO authenticated;

comment on function public.fc_classes_register_assignment_attempt(p_attempt uuid, p_assignment uuid) is '
domain: classes
primary_entity: assignment_attempt
purpose: Register assignment attempt
reads: exam_attempts, exam_attempt_registrations, class_assignments, classes, class_member_periods
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_decide_attempt_assignment(p_assignment uuid, p_user uuid, p_version uuid, p_mode text, p_received timestamp with time zone, p_registered_at timestamp with time zone, p_registered_note text, OUT status text, OUT note text, OUT assignment_id uuid) RETURNS record
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
  v_period public.class_member_periods;
  v_archived_at timestamptz;
  v_org uuid;
  v_counted integer;
begin
  status := 'personal';
  select * into v_assignment from public.class_assignments a where a.id = p_assignment for share;
  if not found then
    note := 'assignment_not_found';
    return;
  end if;
  assignment_id := v_assignment.id;
  if v_assignment.version_id <> p_version then
    note := 'version_mismatch';
    return;
  end if;
  if v_assignment.mode <> p_mode then
    note := 'mode_mismatch';
    return;
  end if;
  select p.* into v_period
  from public.class_member_periods p
  where p.class_id = v_assignment.class_id and p.user_id = p_user and public.fc_classes_get_assignment_period_grants(v_assignment, p)
  order by p.left_at is null desc, p.joined_at desc
  limit 1;
  if not found then
    note := 'not_assigned';
    return;
  end if;
  if v_assignment.opens_at > p_received then
    note := 'not_open';
    return;
  end if;
  if v_assignment.max_attempts is not null then
    select count(*) into v_counted
    from public.exam_attempts x
    where x.assignment_id = v_assignment.id and x.user_id = p_user and x.assignment_status = 'counted';
    if v_counted >= v_assignment.max_attempts then
      note := 'no_attempts_left';
      return;
    end if;
  end if;
  if p_registered_at is not null then
    if p_registered_note is not null then
      note := p_registered_note;
      return;
    end if;
    status := 'counted';
    return;
  end if;
  select c.archived_at, c.owner_org_id into v_archived_at, v_org from public.classes c where c.id = v_assignment.class_id;
  note := case
    when v_assignment.revoked_at is not null then 'revoked'
    when v_archived_at is not null then 'class_archived'
    when v_org is not null and not public.fc_organizations_check_org_active(v_org) then 'org_suspended'
    when v_period.left_at is not null then 'left_class'
    when not public.fc_classes_check_assignment_target_open(v_assignment, p_user) then 'removed_from_targets'
    when v_assignment.scope = 'targets' and exists (
      select 1 from public.class_assignment_targets t where t.assignment_id = v_assignment.id and t.user_id = p_user and t.removed_at is not null
    ) then 'targets_changed'
    when v_assignment.opens_at > greatest(v_period.joined_at, v_assignment.created_at) then 'opened_after_assigned'
  end;
  if note is not null then
    status := 'pending_verification';
    return;
  end if;
  status := 'counted';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_decide_attempt_assignment(p_assignment uuid, p_user uuid, p_version uuid, p_mode text, p_received timestamp with time zone, p_registered_at timestamp with time zone, p_registered_note text, OUT status text, OUT note text, OUT assignment_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_decide_attempt_assignment(p_assignment uuid, p_user uuid, p_version uuid, p_mode text, p_received timestamp with time zone, p_registered_at timestamp with time zone, p_registered_note text, OUT status text, OUT note text, OUT assignment_id uuid) is '
domain: exams
primary_entity: attempt_assignment
purpose: Decide attempt assignment
reads: class_assignments, class_member_periods, exam_attempts, classes, class_assignment_targets
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_decide_pending_attempt(p_attempt uuid, p_decision text, p_note text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_attempt public.exam_attempts;
  v_assignment public.class_assignments;
  v_counted integer;
  v_status text;
  v_reason text;
  v_pending_note text;
  v_org uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  -- Who and which assignment first, without a lock, to take the slot lock before the row lock (the order of exam_save_attempt).
  select * into v_attempt from public.exam_attempts x where x.id = p_attempt;
  if found and v_attempt.assignment_id is not null then
    select * into v_assignment from public.class_assignments a where a.id = v_attempt.assignment_id;
  end if;
  if v_assignment.id is null or not public.fc_classes_check_class_teacher(v_assignment.class_id) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  select c.owner_org_id into v_org from public.classes c where c.id = v_assignment.class_id;
  if v_org is not null then
    perform public.fc_organizations_assert_org_active(v_org);
  end if;
  if p_decision is null or p_decision not in ('count', 'personal') then
    raise exception 'the decision is count or personal' using errcode = '22023';
  end if;
  if char_length(v_note) > 500 then
    raise exception 'the note has at most 500 characters' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'exam_assignment_slot', v_attempt.assignment_id, v_attempt.user_id), 0));
  select * into v_attempt from public.exam_attempts x where x.id = p_attempt for update;
  select * into v_assignment from public.class_assignments a where a.id = v_attempt.assignment_id for share;
  if v_attempt.assignment_status is distinct from 'pending_verification' then
    raise exception 'the attempt does not wait for a decision' using errcode = '23514';
  end if;
  v_pending_note := v_attempt.assignment_note;

  if p_decision = 'personal' then
    v_status := 'personal';
    v_reason := 'teacher_rejected';
  else
    -- "Tính" only while a slot is free; it takes the next one and never displaces a counted attempt (E23).
    select count(*) into v_counted
    from public.exam_attempts x
    where x.assignment_id = v_assignment.id and x.user_id = v_attempt.user_id and x.assignment_status = 'counted';
    if v_assignment.max_attempts is not null and v_counted >= v_assignment.max_attempts then
      v_status := 'personal';
      v_reason := 'no_attempts_left';
    else
      v_status := 'counted';
      v_reason := null;
    end if;
  end if;

  update public.exam_attempts x set
    assignment_status = v_status,
    assignment_note = v_reason,
    verified_by = (select auth.uid()),
    verified_at = now(),
    verification_note = v_note
  where x.id = p_attempt
  returning * into v_attempt;

  perform public.fc_admin_write_audit('assignment.attempt_verified', 'exam_attempt', p_attempt::text,
    jsonb_build_object('assignment_id', v_assignment.id, 'status', 'pending_verification',
      'note', v_pending_note),
    jsonb_build_object('assignment_id', v_assignment.id, 'decision', p_decision, 'status', v_status, 'note', v_reason),
    v_note);

  return jsonb_build_object('id', v_attempt.id, 'assignment_id', v_attempt.assignment_id, 'user_id', v_attempt.user_id,
    'assignment_status', v_attempt.assignment_status, 'assignment_note', v_attempt.assignment_note,
    'verified_by', v_attempt.verified_by, 'verified_at', v_attempt.verified_at, 'verification_note', v_attempt.verification_note);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_decide_pending_attempt(p_attempt uuid, p_decision text, p_note text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_decide_pending_attempt(p_attempt uuid, p_decision text, p_note text) TO authenticated;

comment on function public.fc_exams_decide_pending_attempt(p_attempt uuid, p_decision text, p_note text) is '
domain: exams
primary_entity: pending_attempt
purpose: Decide pending attempt
reads: exam_attempts, class_assignments
writes: exam_attempts
access: authenticated
sync_impact: exam_attempts
';

