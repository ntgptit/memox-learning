CREATE OR REPLACE FUNCTION public.fc_media_commit_publish(p_actor uuid, p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_asset public.media_assets;
begin
  perform public.fc_media_assert_media_actor(p_actor);
  select * into v_asset from public.media_assets a where a.id = p_id for update;
  if not found then
    raise exception 'unknown media' using errcode = '22023';
  end if;
  if v_asset.owner_user_id is not null or v_asset.owner_org_id is not null then
    raise exception 'a personal file cannot be published' using errcode = '42501';
  end if;
  if v_asset.status = 'published' then
    return;
  end if;
  update public.media_assets set status = 'published', published_at = now() where id = p_id;
  -- A removal queued by an earlier unpublish must not run now: it would delete the file this publication serves.
  update public.media_cleanup_tasks
  set done_at = now(), last_error = 'superseded by a new publication'
  where object_key = v_asset.object_path and kind in ('delete_public_object', 'purge_cdn') and done_at is null;
  perform public.fc_admin_write_audit_as(p_actor, 'content.media_published', 'media_asset', p_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_commit_publish(p_actor uuid, p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_commit_publish(p_actor uuid, p_id uuid) TO service_role;

comment on function public.fc_media_commit_publish(p_actor uuid, p_id uuid) is '
domain: media
primary_entity: publish
purpose: Commit publish
reads: media_assets
writes: media_assets, media_cleanup_tasks
access: service_role
sync_impact: none
';
