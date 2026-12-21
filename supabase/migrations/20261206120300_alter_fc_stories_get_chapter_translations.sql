-- Online reading also returns each paragraph's translation (WBS 21.7, STY-51).

CREATE OR REPLACE FUNCTION public.fc_stories_get_chapter(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
begin
  if (select auth.uid()) is null then
    raise exception 'sign in to read stories' using errcode = '42501';
  end if;
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_id and c.status = 'published' and c.deleted_at is null and s.status = 'published' and s.deleted_at is null;
  -- A draft, hidden or deleted chapter reads as unknown: its existence is not revealed (AC-ST11).
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'chapter', jsonb_build_object('id', v_chapter.id, 'story_id', v_chapter.story_id, 'position', v_chapter."position",
      'title', v_chapter.title, 'word_count', v_chapter.word_count, 'first_published_at', v_chapter.first_published_at,
      'updated_at', v_chapter.updated_at),
    'paragraphs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'chapter_id', p.chapter_id, 'position', p."position", 'kind', p.kind, 'body', p.body,
        'asset_id', p.asset_id, 'caption', p.caption, 'translation', t.body
      ) order by p."position") from public.story_paragraphs p
        left join public.story_paragraph_translations t on t.paragraph_id = p.id and t.deleted_at is null where p.chapter_id = p_id and p.deleted_at is null), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_chapter(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_get_chapter(p_id uuid) TO authenticated;

comment on function public.fc_stories_get_chapter(p_id uuid) is '
domain: stories
primary_entity: story_chapter
purpose: A published chapter with its paragraphs and their translations (STY-51), for reading online a story that is not in the library (ST8, STY-14)
reads: stories, story_chapters, story_paragraphs, story_paragraph_translations
writes: none
access: authenticated
sync_impact: none
';
