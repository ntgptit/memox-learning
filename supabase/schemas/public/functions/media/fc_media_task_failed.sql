CREATE OR REPLACE FUNCTION public.fc_media_task_failed(p_task_id bigint, p_error text) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  update public.media_cleanup_tasks set attempts = attempts + 1, last_error = left(p_error, 500) where id = p_task_id and done_at is null
$$;

REVOKE ALL ON FUNCTION public.fc_media_task_failed(p_task_id bigint, p_error text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_task_failed(p_task_id bigint, p_error text) TO service_role;

comment on function public.fc_media_task_failed(p_task_id bigint, p_error text) is '
domain: media
primary_entity: failed
purpose: Task failed
reads: none
writes: media_cleanup_tasks
access: service_role
sync_impact: none
';
