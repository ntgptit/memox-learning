-- Copy of supabase/schemas/public/functions/stories/fc_stories_list_stories_editor.sql (WBS 24.N5, ADR 0009): the editor's list carries illustration_key.
-- Rollback plan: replace it with the body of the earlier version.

CREATE OR REPLACE FUNCTION public.fc_stories_list_stories_editor(p_search text, p_status text, p_limit integer, p_offset integer) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_result jsonb;
begin
  perform public.fc_accounts_assert_content_editor();
  with matching as (
    select s.* from public.stories s
    where s.deleted_at is null
      and (p_status is null or s.status = p_status)
      and (v_search is null or s.title ilike '%' || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%')
  ), page as (
    select m.* from matching m order by m.updated_at desc, m.id
    limit greatest(1, least(coalesce(p_limit, 50), 200)) offset greatest(0, coalesce(p_offset, 0))
  )
  select jsonb_build_object(
    'total', (select count(*) from matching),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', p.title, 'status', p.status, 'is_learnable', p.is_learnable, 'is_completed', p.is_completed,
        'text_language_id', p.text_language_id, 'cover_asset_id', p.cover_asset_id,
        'illustration_key', p.illustration_key, 'updated_at', p.updated_at,
        'chapter_count', (select count(*) from public.story_chapters c where c.story_id = p.id and c.deleted_at is null),
        'published_chapter_count', (select count(*) from public.story_chapters c where c.story_id = p.id and c.deleted_at is null and c.status = 'published')
      ) order by p.updated_at desc, p.id) from page p), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_list_stories_editor(p_search text, p_status text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_list_stories_editor(p_search text, p_status text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_stories_list_stories_editor(p_search text, p_status text, p_limit integer, p_offset integer) is '
domain: stories
primary_entity: story
purpose: Page of stories for the admin list, newest change first, with chapter counts; filter by title and status
reads: stories, story_chapters
writes: none
access: authenticated (content editor)
sync_impact: none
';
