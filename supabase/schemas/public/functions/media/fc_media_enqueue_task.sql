CREATE OR REPLACE FUNCTION public.fc_media_enqueue_task(p_kind text, p_object_key text) RETURNS bigint
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  insert into public.media_cleanup_tasks (kind, object_key) values (p_kind, p_object_key) returning id
$$;

REVOKE ALL ON FUNCTION public.fc_media_enqueue_task(p_kind text, p_object_key text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_enqueue_task(p_kind text, p_object_key text) TO service_role;

comment on function public.fc_media_enqueue_task(p_kind text, p_object_key text) is '
domain: media
primary_entity: task
purpose: Enqueue task
reads: none
writes: none
access: service_role
sync_impact: none
';
