CREATE OR REPLACE FUNCTION public.fc_media_assert_media_actor(p_actor uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_media_check_actor_editor(p_actor) then
    raise exception 'editor or admin role required' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_assert_media_actor(p_actor uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_media_assert_media_actor(p_actor uuid) is '
domain: media
primary_entity: media_actor
purpose: Assert media actor
reads: none
writes: none
access: internal
sync_impact: none
';
