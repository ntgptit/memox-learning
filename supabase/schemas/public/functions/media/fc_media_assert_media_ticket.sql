CREATE OR REPLACE FUNCTION public.fc_media_assert_media_ticket(p_actor uuid, p_id uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_owner uuid;
  v_creator uuid;
begin
  select u.owner_user_id, u.created_by into v_owner, v_creator from public.media_uploads u where u.id = p_id;
  if not found then
    perform public.fc_media_assert_media_actor(p_actor);
    raise exception 'unknown upload' using errcode = '22023';
  end if;
  if v_owner is null then
    perform public.fc_media_assert_media_actor(p_actor);
  end if;
  if v_creator is distinct from p_actor then
    raise exception 'this upload belongs to someone else' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_assert_media_ticket(p_actor uuid, p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_media_assert_media_ticket(p_actor uuid, p_id uuid) is '
domain: media
primary_entity: media_ticket
purpose: Assert media ticket
reads: media_uploads
writes: none
access: internal
sync_impact: none
';
