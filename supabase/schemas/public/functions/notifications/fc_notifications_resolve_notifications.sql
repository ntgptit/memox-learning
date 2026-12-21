CREATE OR REPLACE FUNCTION public.fc_notifications_resolve_notifications(p_ref_kind text, p_ref_id uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_count integer;
begin
  update public.notifications
     set actionable = false, resolved_at = now()
   where actionable and ref_kind = p_ref_kind and ref_id = p_ref_id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_resolve_notifications(p_ref_kind text, p_ref_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_resolve_notifications(p_ref_kind text, p_ref_id uuid) is '
domain: notifications
primary_entity: notifications
purpose: Resolve notifications
reads: none
writes: notifications
access: internal
sync_impact: notifications
';
