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
