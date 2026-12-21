CREATE OR REPLACE FUNCTION public.fc_exams_get_media_json(p_media uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select case when p_media is null then null else (
    select jsonb_build_object('id', m.id, 'kind', m.kind, 'mime_type', m.mime_type) from public.media_assets m where m.id = p_media
  ) end
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_media_json(p_media uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_media_json(p_media uuid) is '
domain: exams
primary_entity: media_json
purpose: Get media json
reads: media_assets
writes: none
access: internal
sync_impact: none
';
