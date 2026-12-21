CREATE OR REPLACE FUNCTION public.fc_media_delete_asset(p_actor uuid, p_id uuid) RETURNS TABLE(task_id bigint, kind text, object_key text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_asset public.media_assets;
  v_found boolean;
begin
  select * into v_asset from public.media_assets a where a.id = p_id for update;
  v_found := found;
  if v_found and (v_asset.owner_user_id is not null or v_asset.owner_org_id is not null) then
    if v_asset.owner_user_id is distinct from p_actor then
      raise exception 'this file belongs to someone else' using errcode = '42501';
    end if;
    delete from public.media_assets where id = p_id;
    if v_asset.purpose is null then
      update public.media_quota_usage q set used_bytes = greatest(q.used_bytes - v_asset.size_bytes, 0), updated_at = now()
      where q.owner_user_id = v_asset.owner_user_id;
    end if;
    insert into public.media_cleanup_tasks (kind, object_key) values ('delete_private_object', v_asset.object_path);
    return query select t.id, t.kind, t.object_key from public.media_cleanup_tasks t
      where t.done_at is null and t.object_key = v_asset.object_path;
    return;
  end if;
  perform public.fc_media_assert_media_actor(p_actor);
  if not v_found then
    return;
  end if;
  if v_asset.status = 'published' then
    raise exception 'unpublish the file before deleting it' using errcode = '23514';
  end if;
  delete from public.media_assets where id = p_id;
  insert into public.media_cleanup_tasks (kind, object_key) values
    ('delete_private_object', v_asset.object_path), ('delete_public_object', v_asset.object_path), ('purge_cdn', v_asset.object_path);
  perform public.fc_admin_write_audit_as(p_actor, 'content.media_deleted', 'media_asset', p_id::text, jsonb_build_object('name', v_asset.original_name, 'kind', v_asset.kind));
  return query select t.id, t.kind, t.object_key from public.media_cleanup_tasks t
    where t.done_at is null and t.object_key = v_asset.object_path;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_delete_asset(p_actor uuid, p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_delete_asset(p_actor uuid, p_id uuid) TO service_role;

comment on function public.fc_media_delete_asset(p_actor uuid, p_id uuid) is '
domain: media
primary_entity: asset
purpose: Delete asset
reads: media_assets, media_cleanup_tasks
writes: media_assets, media_quota_usage
access: service_role
sync_impact: none
';
