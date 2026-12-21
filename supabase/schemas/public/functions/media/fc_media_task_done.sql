CREATE OR REPLACE FUNCTION public.fc_media_task_done(p_task_id bigint) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  update public.media_cleanup_tasks set done_at = now(), last_error = null where id = p_task_id and done_at is null
$$;

REVOKE ALL ON FUNCTION public.fc_media_task_done(p_task_id bigint) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_task_done(p_task_id bigint) TO service_role;

comment on function public.fc_media_task_done(p_task_id bigint) is '
domain: media
primary_entity: done
purpose: Task done
reads: none
writes: media_cleanup_tasks
access: service_role
sync_impact: none
';
