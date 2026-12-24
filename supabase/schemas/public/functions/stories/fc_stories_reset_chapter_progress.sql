-- Forgets the caller's progress in one chapter: the read mark and the place, on every device (STY-20). The chapter's row keeps reset_at so
-- an upload made before the reset cannot bring the mark or the place back. A place read after the reset is kept.
CREATE OR REPLACE FUNCTION public.fc_stories_reset_chapter_progress(p_chapter_id uuid, p_reset_at timestamp with time zone) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_reset_at timestamptz := least(coalesce(p_reset_at, now()), now());
  v_story uuid;
begin
  if v_user is null then
    raise exception 'sign in to reset the chapter progress' using errcode = '42501';
  end if;
  select c.story_id into v_story from public.story_chapters c where c.id = p_chapter_id;
  if v_story is null then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;

  insert into public.user_chapter_progress as u (user_id, story_id, chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_at, reset_at)
  values (v_user, v_story, p_chapter_id, null, 0, null, 0, v_reset_at, v_reset_at)
  on conflict (user_id, chapter_id) do update
     set paragraph_id = case when u.read_at > v_reset_at then u.paragraph_id end,
         char_offset = case when u.read_at > v_reset_at then u.char_offset else 0 end,
         paragraph_position = case when u.read_at > v_reset_at then u.paragraph_position end,
         ratio = case when u.read_at > v_reset_at then u.ratio else 0 end,
         read_at = greatest(u.read_at, v_reset_at),
         reset_at = greatest(u.reset_at, v_reset_at);

  update public.user_story_progress s
     set read_chapter_ids = s.read_chapter_ids - p_chapter_id::text
   where s.user_id = v_user and s.story_id = v_story and s.read_chapter_ids ? p_chapter_id::text;

  update public.user_story_progress s
     set paragraph_id = null, char_offset = 0, paragraph_position = null, ratio = 0, read_at = v_reset_at
   where s.user_id = v_user and s.story_id = v_story and s.chapter_id = p_chapter_id and s.read_at <= v_reset_at;
  return 'reset';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_reset_chapter_progress(p_chapter_id uuid, p_reset_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_reset_chapter_progress(p_chapter_id uuid, p_reset_at timestamp with time zone) TO authenticated;

comment on function public.fc_stories_reset_chapter_progress(p_chapter_id uuid, p_reset_at timestamp with time zone) is '
domain: stories
primary_entity: user_chapter_progress
purpose: Forget the caller''s read mark and place in one chapter, so uploads made before the reset cannot bring them back; a place read after it stays (STY-20, AC-ST27, AC-ST28)
reads: story_chapters, user_chapter_progress, user_story_progress
writes: user_chapter_progress, user_story_progress
access: authenticated (own row)
sync_impact: user_stories
';
