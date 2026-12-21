CREATE OR REPLACE FUNCTION public.fc_media_expire_uploads() RETURNS TABLE(id uuid, upload_key text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_ticket record;
  v_orphan record;
begin
  for v_ticket in
    update public.media_uploads u
    set status = 'failed', failure = 'expired'
    where u.status = 'pending' and u.expires_at + interval '10 minutes' < now()
    returning u.id, u.upload_key
  loop
    perform public.fc_media_release_media_reservation(v_ticket.id);
    id := v_ticket.id;
    upload_key := v_ticket.upload_key;
    return next;
  end loop;
  for v_orphan in
    delete from public.media_assets a
    where a.purpose = 'avatar' and a.created_at < now() - interval '1 hour'
      and not exists (select 1 from public.user_avatars ua where ua.asset_id = a.id)
    returning a.object_path
  loop
    insert into public.media_cleanup_tasks (kind, object_key) values ('delete_private_object', v_orphan.object_path);
  end loop;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_expire_uploads() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_expire_uploads() TO service_role;

comment on function public.fc_media_expire_uploads() is '
domain: media
primary_entity: uploads
purpose: Expire uploads
reads: media_assets, user_avatars
writes: media_uploads, media_assets
access: service_role
sync_impact: none
';
