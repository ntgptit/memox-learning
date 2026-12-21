CREATE OR REPLACE FUNCTION public.fc_media_get_asset_usages(p_id uuid)
RETURNS TABLE(
  module text,
  entity_type text,
  entity_id uuid,
  entity_label text,
  role text,
  usage_state text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
declare
  v_asset public.media_assets;
begin
  perform public.fc_accounts_assert_permission('media.manage');
  select * into v_asset from public.media_assets a where a.id = p_id;
  if not found then
    raise exception 'unknown media' using errcode = '22023';
  end if;
  if v_asset.owner_user_id is not null or v_asset.owner_org_id is not null or v_asset.purpose is not null then
    raise exception 'only system media usages can be inspected' using errcode = '42501';
  end if;
  return query
  select u.module, u.entity_type, u.entity_id, u.entity_label, u.role, u.usage_state
  from private.fc_media_list_asset_usages_internal(p_id) u
  order by u.module, u.entity_type, u.entity_label, u.role;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_get_asset_usages(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_get_asset_usages(p_id uuid) TO authenticated;

comment on function public.fc_media_get_asset_usages(p_id uuid) is '
domain: media
primary_entity: media_asset_usages
purpose: List every live reference of a system media asset across modules and entities
reads: media_assets, exams, exam_versions, exam_attempts, exam_items, question_groups, questions, question_options, stories, story_chapters, story_paragraphs, media_asset_usages
writes: none
access: authenticated
sync_impact: none
';
