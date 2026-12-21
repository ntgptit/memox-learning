CREATE OR REPLACE FUNCTION public.fc_media_list_my_media() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'kind', a.kind, 'mime_type', a.mime_type, 'size_bytes', a.size_bytes, 'original_name', a.original_name, 'created_at', a.created_at)
    order by a.created_at desc, a.id), '[]'::jsonb)
  from public.media_assets a
  where a.owner_user_id = (select auth.uid()) and a.purpose is null
$$;

REVOKE ALL ON FUNCTION public.fc_media_list_my_media() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_list_my_media() TO authenticated;

comment on function public.fc_media_list_my_media() is '
domain: media
primary_entity: my_media
purpose: List my media
reads: media_assets
writes: none
access: authenticated
sync_impact: none
';
