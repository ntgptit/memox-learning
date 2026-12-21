CREATE OR REPLACE FUNCTION public.fc_accounts_record_admin_invite(p_actor uuid, p_user uuid, p_email text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_check_admin_invite(p_actor);
  perform public.fc_admin_write_audit_as(
    p_actor, 'user.invited', 'user', p_user::text, null,
    jsonb_build_object('email', left(p_email, 1) || '***' || substr(p_email, position('@' in p_email)))
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_record_admin_invite(p_actor uuid, p_user uuid, p_email text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_record_admin_invite(p_actor uuid, p_user uuid, p_email text) TO service_role;

comment on function public.fc_accounts_record_admin_invite(p_actor uuid, p_user uuid, p_email text) is '
domain: accounts
primary_entity: admin_invite
purpose: Record admin invite
reads: none
writes: none
access: service_role
sync_impact: none
';
