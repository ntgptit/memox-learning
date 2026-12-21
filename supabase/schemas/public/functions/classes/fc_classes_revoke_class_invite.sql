CREATE OR REPLACE FUNCTION public.fc_classes_revoke_class_invite(p_invite uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class uuid;
begin
  select class_id into v_class from public.class_invites where id = p_invite;
  if not found then
    raise exception 'unknown invite' using errcode = '42501';
  end if;
  perform public.fc_classes_get_class_for_write(v_class, 'teach');
  update public.class_invites set revoked_at = coalesce(revoked_at, now()) where id = p_invite;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_revoke_class_invite(p_invite uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_revoke_class_invite(p_invite uuid) TO authenticated;

comment on function public.fc_classes_revoke_class_invite(p_invite uuid) is '
domain: classes
primary_entity: class_invite
purpose: Revoke class invite
reads: class_invites
writes: class_invites
access: authenticated
sync_impact: none
';
