-- Check whether learners can see a media asset in a published story (cover or chapter image) (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_check_media_in_use(p_media uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.stories s
    where s.cover_asset_id = p_media and s.status = 'published' and s.deleted_at is null
  ) or exists (
    select 1 from public.story_paragraphs p
    join public.story_chapters c on c.id = p.chapter_id
    join public.stories s on s.id = c.story_id
    where p.asset_id = p_media and p.deleted_at is null
      and c.status = 'published' and c.deleted_at is null and s.status = 'published' and s.deleted_at is null
  )
$$;

REVOKE ALL ON FUNCTION public.fc_stories_check_media_in_use(p_media uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_stories_check_media_in_use(p_media uuid) is '
domain: stories
primary_entity: media_in_use
purpose: Check whether learners can see a media asset in a published story (cover or chapter image)
reads: stories, story_chapters, story_paragraphs
writes: none
access: internal
sync_impact: none
';
