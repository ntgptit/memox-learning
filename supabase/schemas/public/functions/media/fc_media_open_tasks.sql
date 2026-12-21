CREATE OR REPLACE FUNCTION public.fc_media_open_tasks(p_limit integer DEFAULT 100, p_object_key text DEFAULT NULL::text) RETURNS TABLE(task_id bigint, kind text, object_key text, attempts integer, last_error text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select t.id, t.kind, t.object_key, t.attempts, t.last_error from public.media_cleanup_tasks t
  where t.done_at is null and (p_object_key is null or t.object_key = p_object_key)
  order by t.created_at, t.id
  limit least(greatest(coalesce(p_limit, 100), 1), 500)
$$;

REVOKE ALL ON FUNCTION public.fc_media_open_tasks(p_limit integer, p_object_key text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_open_tasks(p_limit integer, p_object_key text) TO service_role;

comment on function public.fc_media_open_tasks(p_limit integer, p_object_key text) is '
domain: media
primary_entity: tasks
purpose: Open tasks
reads: media_cleanup_tasks
writes: none
access: service_role
sync_impact: none
';
