CREATE OR REPLACE FUNCTION public.fc_media_update_asset_context(
  p_id uuid,
  p_module text DEFAULT NULL::text,
  p_entity_type text DEFAULT NULL::text,
  p_entity_id uuid DEFAULT NULL::uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
declare
  v_asset public.media_assets;
  v_actor uuid := (select auth.uid());
begin
  perform public.fc_accounts_assert_permission('media.manage');
  select * into v_asset from public.media_assets a where a.id = p_id for update;
  if not found then
    raise exception 'unknown media' using errcode = '22023';
  end if;
  if v_asset.owner_user_id is not null or v_asset.owner_org_id is not null or v_asset.purpose is not null then
    raise exception 'only system media can be classified by module' using errcode = '42501';
  end if;
  if p_module is not null and p_module not in ('exams', 'stories', 'ebooks', 'curated', 'shared') then
    raise exception 'unknown module %', p_module using errcode = '22023';
  end if;
  if (p_entity_type is null) <> (p_entity_id is null) then
    raise exception 'entity type and entity id must be set together' using errcode = '22023';
  end if;
  if p_entity_type is not null and not (
    (p_entity_type = 'exam' and p_module = 'exams')
    or (p_entity_type in ('story', 'story_chapter') and p_module = 'stories')
    or (p_entity_type in ('ebook', 'ebook_chapter') and p_module = 'ebooks')
    or (p_entity_type = 'curated_deck' and p_module = 'curated')
  ) then
    raise exception 'entity type % does not match module %', p_entity_type, coalesce(p_module, 'null') using errcode = '23514';
  end if;

  update public.media_assets
  set module = p_module,
      context_entity_type = p_entity_type,
      context_entity_id = p_entity_id
  where id = p_id;

  perform public.fc_admin_write_audit_as(
    v_actor,
    'content.media_context_updated',
    'media_asset',
    p_id::text,
    jsonb_build_object('module', v_asset.module, 'entity_type', v_asset.context_entity_type, 'entity_id', v_asset.context_entity_id),
    jsonb_build_object('module', p_module, 'entity_type', p_entity_type, 'entity_id', p_entity_id)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_update_asset_context(p_id uuid, p_module text, p_entity_type text, p_entity_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_update_asset_context(p_id uuid, p_module text, p_entity_type text, p_entity_id uuid) TO authenticated;

comment on function public.fc_media_update_asset_context(p_id uuid, p_module text, p_entity_type text, p_entity_id uuid) is '
domain: media
primary_entity: media_asset
purpose: Reclassify a system media asset into a module and optional entity context with audit trail
reads: media_assets
writes: media_assets
access: authenticated
sync_impact: none
';
