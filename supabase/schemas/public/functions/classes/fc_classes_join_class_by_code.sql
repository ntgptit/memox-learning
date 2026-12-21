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
