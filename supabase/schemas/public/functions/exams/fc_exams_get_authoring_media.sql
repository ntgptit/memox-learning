CREATE OR REPLACE FUNCTION public.fc_exams_get_authoring_media(p_media uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object('id', m.id, 'name', m.original_name, 'kind', m.kind, 'status', m.status)
  from public.media_assets m where m.id = p_media
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_authoring_media(p_media uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_authoring_media(p_media uuid) is '
domain: exams
primary_entity: authoring_media
purpose: Get authoring media
reads: media_assets
writes: none
access: internal
sync_impact: none
';
