-- Saves the caller's reading position in a story, merged with what the server holds (STY-16, STY-17). The newest read_at keeps the
-- position; read chapters are always the union, so an older upload adds its chapters without moving the position back. A chapter the
-- learner reset (fc_stories_reset_chapter_progress) is not added back until it has a place read after the reset (STY-20).
CREATE OR REPLACE FUNCTION public.fc_stories_save_reading_position(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid, p_char_offset integer,
    p_paragraph_position integer, p_ratio double precision, p_read_chapter_ids jsonb, p_read_at timestamp with time zone) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_read_at timestamptz := least(coalesce(p_read_at, now()), now());
  v_paragraph uuid := p_paragraph_id;
  v_read jsonb;
  v_row public.user_story_progress;
begin
  if v_user is null then
    raise exception 'sign in to save the reading position' using errcode = '42501';
  end if;
  if p_story_id is null or not exists (select 1 from public.stories s where s.id = p_story_id) then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  if p_ratio is null or p_ratio < 0 or p_ratio > 1 then
    raise exception 'the ratio is between 0 and 1' using errcode = '22023';
  end if;
  if p_char_offset is null or p_char_offset < 0 or (p_paragraph_position is not null and p_paragraph_position < 1) then
    raise exception 'the anchor is not a place in the chapter' using errcode = '22023';
  end if;
  if p_chapter_id is not null and not exists (select 1 from public.story_chapters c where c.id = p_chapter_id and c.story_id = p_story_id) then
    raise exception 'the chapter is not in the story' using errcode = '22023';
  end if;
  if v_paragraph is not null and (p_chapter_id is null
      or not exists (select 1 from public.story_paragraphs p where p.id = v_paragraph and p.chapter_id = p_chapter_id)) then
    v_paragraph := null;
  end if;
  select coalesce(jsonb_agg(distinct c.id), '[]'::jsonb) into v_read
    from jsonb_array_elements_text(case when jsonb_typeof(p_read_chapter_ids) = 'array' then p_read_chapter_ids else '[]'::jsonb end) r(value)
    join public.story_chapters c on c.id::text = r.value and c.story_id = p_story_id
   where not exists (select 1 from public.user_chapter_progress u
                      where u.user_id = v_user and u.chapter_id = c.id and u.reset_at is not null and u.read_at <= u.reset_at);

  select * into v_row from public.user_story_progress where user_id = v_user and story_id = p_story_id for update;
  if not found then
    insert into public.user_story_progress (user_id, story_id, chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_chapter_ids, read_at)
    values (v_user, p_story_id, p_chapter_id, v_paragraph, p_char_offset, p_paragraph_position, p_ratio, v_read, v_read_at)
    on conflict (user_id, story_id) do nothing;
    if found then
      return 'saved';
    end if;
    select * into v_row from public.user_story_progress where user_id = v_user and story_id = p_story_id for update;
  end if;

  select coalesce(jsonb_agg(distinct value), '[]'::jsonb) into v_read
    from (select jsonb_array_elements(v_row.read_chapter_ids) value union select jsonb_array_elements(v_read)) merged;
  if v_read_at < v_row.read_at then
    if v_read is distinct from v_row.read_chapter_ids then
      update public.user_story_progress set read_chapter_ids = v_read where id = v_row.id;
    end if;
    return 'stale';
  end if;
  update public.user_story_progress
     set chapter_id = p_chapter_id, paragraph_id = v_paragraph, char_offset = p_char_offset, paragraph_position = p_paragraph_position,
         ratio = p_ratio, read_chapter_ids = v_read, read_at = v_read_at
   where id = v_row.id;
  return 'saved';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_save_reading_position(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid, p_char_offset integer, p_paragraph_position integer, p_ratio double precision, p_read_chapter_ids jsonb, p_read_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_save_reading_position(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid, p_char_offset integer, p_paragraph_position integer, p_ratio double precision, p_read_chapter_ids jsonb, p_read_at timestamp with time zone) TO authenticated;

comment on function public.fc_stories_save_reading_position(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid, p_char_offset integer, p_paragraph_position integer, p_ratio double precision, p_read_chapter_ids jsonb, p_read_at timestamp with time zone) is '
domain: stories
primary_entity: user_story_progress
purpose: Save the caller''s reading position in a story, merged with the server''s - the newest read_at keeps the position, read chapters are the union, less the chapters reset and not read since; saved or stale (STY-16, STY-17, STY-20, AC-ST19, AC-ST20)
reads: stories, story_chapters, story_paragraphs, user_story_progress, user_chapter_progress
writes: user_story_progress
access: authenticated (own row)
sync_impact: user_stories
';
