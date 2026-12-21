-- Copy of supabase/schemas/public/functions/stories/fc_stories_save_chapter_position.sql (WBS 28.8; stories.md STY-12, STY-17, AC-ST24).
-- Rollback: drop function public.fc_stories_save_chapter_position(uuid, uuid, integer, integer, double precision, timestamptz).

CREATE OR REPLACE FUNCTION public.fc_stories_save_chapter_position(p_chapter_id uuid, p_paragraph_id uuid, p_char_offset integer,
    p_paragraph_position integer, p_ratio double precision, p_read_at timestamp with time zone) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_read_at timestamptz := least(coalesce(p_read_at, now()), now());
  v_paragraph uuid := p_paragraph_id;
  v_story uuid;
  v_row public.user_chapter_progress;
begin
  if v_user is null then
    raise exception 'sign in to save the reading position' using errcode = '42501';
  end if;
  select c.story_id into v_story from public.story_chapters c where c.id = p_chapter_id;
  if v_story is null then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  if p_ratio is null or p_ratio < 0 or p_ratio > 1 then
    raise exception 'the ratio is between 0 and 1' using errcode = '22023';
  end if;
  if p_char_offset is null or p_char_offset < 0 or (p_paragraph_position is not null and p_paragraph_position < 1) then
    raise exception 'the anchor is not a place in the chapter' using errcode = '22023';
  end if;
  if v_paragraph is not null and not exists (select 1 from public.story_paragraphs p where p.id = v_paragraph and p.chapter_id = p_chapter_id) then
    v_paragraph := null;
  end if;

  insert into public.user_chapter_progress (user_id, story_id, chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_at)
  values (v_user, v_story, p_chapter_id, v_paragraph, p_char_offset, p_paragraph_position, p_ratio, v_read_at)
  on conflict (user_id, chapter_id) do nothing;
  if found then
    return 'saved';
  end if;

  select * into v_row from public.user_chapter_progress where user_id = v_user and chapter_id = p_chapter_id for update;
  if v_read_at < v_row.read_at then
    return 'stale';
  end if;
  update public.user_chapter_progress
     set paragraph_id = v_paragraph, char_offset = p_char_offset, paragraph_position = p_paragraph_position, ratio = p_ratio, read_at = v_read_at
   where id = v_row.id;
  return 'saved';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_save_chapter_position(p_chapter_id uuid, p_paragraph_id uuid, p_char_offset integer, p_paragraph_position integer, p_ratio double precision, p_read_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_save_chapter_position(p_chapter_id uuid, p_paragraph_id uuid, p_char_offset integer, p_paragraph_position integer, p_ratio double precision, p_read_at timestamp with time zone) TO authenticated;

comment on function public.fc_stories_save_chapter_position(p_chapter_id uuid, p_paragraph_id uuid, p_char_offset integer, p_paragraph_position integer, p_ratio double precision, p_read_at timestamp with time zone) is '
domain: stories
primary_entity: user_chapter_progress
purpose: Save where the caller stopped in a chapter, merged with the server''s - the newest read_at keeps the place; saved or stale (STY-12, STY-17, AC-ST24)
reads: story_chapters, story_paragraphs, user_chapter_progress
writes: user_chapter_progress
access: authenticated (own row)
sync_impact: user_stories
';
