CREATE OR REPLACE FUNCTION public.fc_admin_write_audit(p_action text, p_target_type text, p_target_id text, p_before jsonb DEFAULT NULL::jsonb, p_after jsonb DEFAULT NULL::jsonb, p_reason text DEFAULT NULL::text) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, before, after, reason)
  values ((select auth.uid()), p_action, p_target_type, p_target_id, p_before, p_after, p_reason)
$$;

REVOKE ALL ON FUNCTION public.fc_admin_write_audit(p_action text, p_target_type text, p_target_id text, p_before jsonb, p_after jsonb, p_reason text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_admin_write_audit(p_action text, p_target_type text, p_target_id text, p_before jsonb, p_after jsonb, p_reason text) is '
domain: admin
primary_entity: audit
purpose: Write audit
reads: none
writes: none
access: internal
sync_impact: none
';
