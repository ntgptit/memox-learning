CREATE OR REPLACE FUNCTION public.fc_media_resolve_asset(p_actor uuid, p_id uuid) RETURNS TABLE(object_path text, mime_type text, status text, is_editor boolean)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_editor boolean := public.fc_media_check_actor_editor(p_actor);
  v_admin boolean;
begin
  if p_actor is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  v_admin := public.fc_accounts_check_actor_permission(p_actor, 'media.view_personal');
  return query
  select a.object_path, a.mime_type, a.status, v_editor
  from public.media_assets a
  where a.id = p_id
    and (
      (a.owner_user_id is null and a.owner_org_id is null and (v_editor or a.status = 'published'))
      or a.owner_user_id = p_actor
      or (a.purpose = 'avatar' and v_admin)
    );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_resolve_asset(p_actor uuid, p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_resolve_asset(p_actor uuid, p_id uuid) TO service_role;

comment on function public.fc_media_resolve_asset(p_actor uuid, p_id uuid) is '
domain: media
primary_entity: asset
purpose: Resolve asset
reads: user_roles, media_assets
writes: none
access: service_role
sync_impact: none
';
