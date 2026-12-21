-- Copy every learner's reading position into the place of the chapter it points at (WBS 28.8; plan RP7), so chapters read before
-- user_chapter_progress existed still open where the learner stopped. Safe to re-run: an existing chapter row is kept.
-- Rollback plan: delete from public.user_chapter_progress (the rows can be copied again).
insert into public.user_chapter_progress (user_id, story_id, chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_at)
select p.user_id, p.story_id, p.chapter_id, p.paragraph_id, p.char_offset, p.paragraph_position, p.ratio, p.read_at
  from public.user_story_progress p
  join public.story_chapters c on c.id = p.chapter_id and c.story_id = p.story_id
on conflict (user_id, chapter_id) do nothing;
