-- Copy of supabase/schemas/private/functions/stories/fc_stories_count_chapter_like_trigger.sql, wired to story_chapter_likes (WBS 21.11).
-- Moves story_stats.like_count by the change a like row makes (WBS 21.11, STY-21, AC-ST05): a new or restored like +1, a withdrawn or
-- removed one -1, an upload of the same state 0. A delta under the stats row's lock stays right when learners like at the same time.

CREATE OR REPLACE FUNCTION private.fc_stories_count_chapter_like_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story_id uuid;
  v_delta integer := 0;
begin
  if tg_op in ('INSERT', 'UPDATE') and new.deleted_at is null then
    v_delta := v_delta + 1;
  end if;
  if tg_op in ('UPDATE', 'DELETE') and old.deleted_at is null then
    v_delta := v_delta - 1;
  end if;
  if v_delta = 0 then
    return null;
  end if;
  v_story_id := case when tg_op = 'DELETE' then old.story_id else new.story_id end;
  -- A withdrawn like only updates: a deleted story's cascade must not insert a stats row for it.
  if v_delta < 0 then
    update public.story_stats set like_count = greatest(like_count + v_delta, 0), updated_at = now() where story_id = v_story_id;
    return null;
  end if;
  insert into public.story_stats as s (story_id, like_count)
  values (v_story_id, v_delta)
  on conflict (story_id) do update set like_count = s.like_count + v_delta, updated_at = now();
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_count_chapter_like_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_count_chapter_like_trigger() is '
domain: stories
primary_entity: story_stats
purpose: Trigger: move a story''s like count by what a like row change adds or withdraws
reads: story_chapter_likes
writes: story_stats
access: trigger
sync_impact: global_story_catalogue
';

CREATE TRIGGER trg_story_chapter_likes__after_write AFTER INSERT OR UPDATE OR DELETE ON public.story_chapter_likes
    FOR EACH ROW EXECUTE FUNCTION private.fc_stories_count_chapter_like_trigger();
