-- A story with its tags and every chapter that is not deleted (drafts included), for the editor (docs/product/features/stories.md, WBS 21.1).

CREATE OR REPLACE FUNCTION public.fc_stories_get_story_editor(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
begin
  perform public.fc_accounts_assert_content_editor();
  select * into v_story from public.stories s where s.id = p_id and s.deleted_at is null;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'story', to_jsonb(v_story) - 'deleted_at' - 'created_by'
      || jsonb_build_object('tag_ids', coalesce((select jsonb_agg(t.tag_id order by t.tag_id) from public.story_tags t where t.story_id = p_id), '[]'::jsonb)),
    'chapters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'position', c."position", 'title', c.title, 'status', c.status, 'first_published_at', c.first_published_at,
        'word_count', c.word_count, 'updated_at', c.updated_at
      ) order by c."position") from public.story_chapters c where c.story_id = p_id and c.deleted_at is null), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_story_editor(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_get_story_editor(p_id uuid) TO authenticated;

comment on function public.fc_stories_get_story_editor(p_id uuid) is '
domain: stories
primary_entity: story
purpose: A story with its tags and every chapter that is not deleted (drafts included), for the editor
reads: stories, story_tags, story_chapters
writes: none
access: authenticated (content editor)
sync_impact: none
';
