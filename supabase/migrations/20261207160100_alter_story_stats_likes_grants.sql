-- Narrow the privileges of story_stats and story_chapter_likes to what their migrations meant (stories.md section 7).
-- Both migrations granted without revoking first, so Supabase's default privileges left ALL (TRUNCATE included, which RLS does not
-- check) to anon and authenticated. story_stats is written only by security definer triggers; likes are written by their owner through
-- the PowerSync upload (insert, update for the soft delete).
-- Rollback plan: none needed; re-granting would only restore the unintended privileges.
REVOKE ALL ON TABLE public.story_stats, public.story_chapter_likes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.story_stats TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.story_chapter_likes TO authenticated;
