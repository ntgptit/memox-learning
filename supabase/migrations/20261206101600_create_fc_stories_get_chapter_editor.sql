-- A chapter (any status) with its blocks in the shape fc_stories_save_chapter_content takes, for the editor (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_get_chapter_editor(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
begin
  perform public.fc_accounts_assert_content_editor();
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_id and c.deleted_at is null and s.deleted_at is null;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'chapter', to_jsonb(v_chapter) - 'deleted_at',
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'text', p.body ->> 'text', 'marks', coalesce(p.body -> 'marks', '[]'::jsonb),
        'asset_id', p.asset_id, 'caption', p.caption
      ) order by p."position") from public.story_paragraphs p where p.chapter_id = p_id and p.deleted_at is null), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_chapter_editor(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_get_chapter_editor(p_id uuid) TO authenticated;

comment on function public.fc_stories_get_chapter_editor(p_id uuid) is '
domain: stories
primary_entity: story_chapter
purpose: A chapter (any status) with its blocks in the shape fc_stories_save_chapter_content takes, for the editor
reads: stories, story_chapters, story_paragraphs
writes: none
access: authenticated (content editor)
sync_impact: none
';
