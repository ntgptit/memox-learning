CREATE OR REPLACE FUNCTION public.fc_admin_write_audit_as(p_actor uuid, p_action text, p_target_type text, p_target_id text, p_before jsonb DEFAULT NULL::jsonb, p_after jsonb DEFAULT NULL::jsonb) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, before, after)
  values (p_actor, p_action, p_target_type, p_target_id, p_before, p_after)
$$;

REVOKE ALL ON FUNCTION public.fc_admin_write_audit_as(p_actor uuid, p_action text, p_target_type text, p_target_id text, p_before jsonb, p_after jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_admin_write_audit_as(p_actor uuid, p_action text, p_target_type text, p_target_id text, p_before jsonb, p_after jsonb) is '
domain: admin
primary_entity: audit_as
purpose: Write audit as
reads: none
writes: none
access: internal
sync_impact: none
';
