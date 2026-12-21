-- Copy of supabase/schemas/public/functions/stories/fc_stories_set_story_illustration.sql (WBS 24.N5, ADR 0009): an editor sets the picture of a story.
-- Rollback plan: drop function public.fc_stories_set_story_illustration(uuid, smallint) after the app stops calling it.

CREATE OR REPLACE FUNCTION public.fc_stories_set_story_illustration(p_story_id uuid, p_illustration_key smallint) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_content_editor();
  -- null puts the story back on the picture its id points to; a key outside 1..30 is refused by stories_illustration_key_range_check.
  -- An uploaded cover still wins over the picture on every screen (ADR 0008 point 3).
  update public.stories set illustration_key = p_illustration_key where id = p_story_id and deleted_at is null;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('content.story_updated', 'story', p_story_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_set_story_illustration(p_story_id uuid, p_illustration_key smallint) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_set_story_illustration(p_story_id uuid, p_illustration_key smallint) TO authenticated;

comment on function public.fc_stories_set_story_illustration(p_story_id uuid, p_illustration_key smallint) is '
domain: stories
primary_entity: story_illustration
purpose: Set the picture of a story from the default set of 30, shown when it has no uploaded cover (null = the one its id points to; ADR 0009)
reads: stories
writes: stories, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue
';
