CREATE OR REPLACE FUNCTION public.fc_media_release_media_reservation(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_owner uuid;
  v_bytes bigint;
begin
  select u.owner_user_id, u.reserved_bytes into v_owner, v_bytes from public.media_uploads u where u.id = p_id for update;
  if v_owner is null or coalesce(v_bytes, 0) = 0 then
    return;
  end if;
  update public.media_uploads set reserved_bytes = 0 where id = p_id;
  update public.media_quota_usage q set used_bytes = greatest(q.used_bytes - v_bytes, 0), updated_at = now() where q.owner_user_id = v_owner;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_release_media_reservation(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_media_release_media_reservation(p_id uuid) is '
domain: media
primary_entity: media_reservation
purpose: Release media reservation
reads: media_uploads
writes: media_uploads, media_quota_usage
access: internal
sync_impact: none
';
