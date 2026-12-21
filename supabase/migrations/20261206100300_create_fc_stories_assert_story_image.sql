-- Assert that a media asset is a system image a story may show, published when learners can see it (ST4, STY-01) (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_assert_story_image(p_asset uuid, p_require_published boolean) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_asset public.media_assets;
begin
  select * into v_asset from public.media_assets a where a.id = p_asset;
  if not found or v_asset.kind <> 'image' or v_asset.owner_user_id is not null or v_asset.owner_org_id is not null or v_asset.purpose is not null then
    raise exception 'a story image must be a system image of the media library' using errcode = '23503';
  end if;
  if p_require_published and v_asset.status <> 'published' then
    raise exception 'publish the image % before the story or chapter that shows it', p_asset using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_assert_story_image(p_asset uuid, p_require_published boolean) FROM PUBLIC, anon, authenticated;

comment on function public.fc_stories_assert_story_image(p_asset uuid, p_require_published boolean) is '
domain: stories
primary_entity: story_image
purpose: Assert that a media asset is a system image a story may show, published when learners can see it (ST4, STY-01)
reads: media_assets
writes: none
access: internal
sync_impact: none
';
