CREATE OR REPLACE FUNCTION public.fc_classes_create_email_invite(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_hash text := public.fc_classes_hash_invite_email(p_email);
  v_id uuid;
begin
  perform public.fc_classes_assert_invite_class(p_actor, p_class);
  -- Someone already in the class is not invited again; the teacher is told the same thing either way.
  if p_invitee is not null and exists (select 1 from public.class_members m where m.class_id = p_class and m.user_id = p_invitee and m.left_at is null) then
    return null;
  end if;
  select i.id into v_id from public.class_invites i
  where i.class_id = p_class and i.kind = 'email' and i.accepted_at is null and i.revoked_at is null and (i.expires_at is null or i.expires_at > now())
    and ((p_invitee is not null and i.invitee_user_id = p_invitee) or (p_invitee is null and i.email_hash = v_hash))
  limit 1;
  if found then
    return v_id;
  end if;
  -- An address with an account is matched by the account, one without by its hash until that person signs up.
  insert into public.class_invites (class_id, kind, invitee_user_id, email_hash, expires_at, created_by)
  values (p_class, 'email', p_invitee, case when p_invitee is null then v_hash end, now() + interval '14 days', p_actor)
  returning id into v_id;
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_create_email_invite(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_create_email_invite(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) TO service_role;

comment on function public.fc_classes_create_email_invite(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) is '
domain: classes
primary_entity: class_invite
purpose: Record a pending invite to a class by e-mail for an account, or for an address without one (E14, E20)
reads: classes, class_members, org_members, organizations, class_invites
writes: class_invites
access: service_role
sync_impact: none
';
