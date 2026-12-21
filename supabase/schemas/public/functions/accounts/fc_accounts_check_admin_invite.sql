CREATE OR REPLACE FUNCTION public.fc_accounts_check_admin_invite(p_actor uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_accounts_check_actor_permission(p_actor, 'users.invite') then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if (select count(*) from public.admin_audit_logs l where l.actor_id = p_actor and l.action = 'user.invited' and l.occurred_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many invitations in the last hour' using errcode = '53400';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_admin_invite(p_actor uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_admin_invite(p_actor uuid) TO service_role;

comment on function public.fc_accounts_check_admin_invite(p_actor uuid) is '
domain: accounts
primary_entity: admin_invite
purpose: Check admin invite
reads: user_roles, admin_audit_logs
writes: none
access: service_role
sync_impact: none
';
