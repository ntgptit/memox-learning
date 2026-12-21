-- Copy of supabase/schemas/private/functions/stories/fc_stories_count_reader_trigger.sql, wired to user_story_progress (WBS 21.11).
-- Moves story_stats.reader_count when a learner first has a reading position in a story, or loses it (WBS 21.11; stories.md §8).

CREATE OR REPLACE FUNCTION private.fc_stories_count_reader_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- A removed position only updates: a deleted story's cascade must not insert a stats row for it.
  if tg_op = 'DELETE' then
    update public.story_stats set reader_count = greatest(reader_count - 1, 0), updated_at = now() where story_id = old.story_id;
    return null;
  end if;
  insert into public.story_stats as s (story_id, reader_count)
  values (new.story_id, 1)
  on conflict (story_id) do update set reader_count = s.reader_count + 1, updated_at = now();
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_count_reader_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_count_reader_trigger() is '
domain: stories
primary_entity: story_stats
purpose: Trigger: count the learners with a reading position in a story
reads: user_story_progress
writes: story_stats
access: trigger
sync_impact: global_story_catalogue
';

CREATE TRIGGER trg_user_story_progress__after_insert_delete AFTER INSERT OR DELETE ON public.user_story_progress
    FOR EACH ROW EXECUTE FUNCTION private.fc_stories_count_reader_trigger();
