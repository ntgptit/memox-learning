-- Counts the readers learners already have (WBS 21.11): the reader trigger counts only positions saved from now on. No like exists yet.
-- Rollback plan: delete from public.story_stats (the triggers rebuild nothing; the counts start again from zero).
INSERT INTO public.story_stats (story_id, reader_count)
SELECT p.story_id, count(*)
  FROM public.user_story_progress p
 GROUP BY p.story_id
ON CONFLICT (story_id) DO UPDATE SET reader_count = excluded.reader_count, updated_at = now();
