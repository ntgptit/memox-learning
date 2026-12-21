CREATE OR REPLACE FUNCTION public.fc_classes_create_class(p_name text, p_org uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_class public.classes;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_org is null and not public.fc_classes_check_create_class() then
    raise exception 'the teacher role is required to create a class' using errcode = '42501';
  end if;
  if p_org is not null and not public.fc_organizations_check_create_org_class(p_org) then
    raise exception 'creating classes in this organization is not allowed' using errcode = '42501';
  end if;
  insert into public.classes (owner_user_id, owner_org_id, name, join_code)
  values (case when p_org is null then v_user end, p_org, btrim(coalesce(p_name, '')), public.fc_classes_create_class_join_code())
  returning * into v_class;
  insert into public.class_members (class_id, user_id, role) values (v_class.id, v_user, 'teacher');
  insert into public.class_member_periods (class_id, user_id, role, joined_via) values (v_class.id, v_user, 'teacher', 'creator');
  return public.fc_classes_get_teacher_payload(v_class);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_create_class(p_name text, p_org uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_create_class(p_name text, p_org uuid) TO authenticated;

comment on function public.fc_classes_create_class(p_name text, p_org uuid) is '
domain: classes
primary_entity: class
purpose: Create class
reads: none
writes: none
access: authenticated
sync_impact: none
';
