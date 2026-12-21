-- Copy of supabase/schemas/private/functions/stories/fc_stories_can_see_comment.sql (WBS 21.12).
-- Whether a reader sees a comment (STY-33, STY-36, STY-37): every visible one, and their own while it is hidden (with its label).
-- A deleted comment is never shown itself; a deleted root with replies becomes a placeholder (decided by the list).
CREATE OR REPLACE FUNCTION private.fc_stories_can_see_comment(p_comment public.story_comments, p_viewer uuid) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select p_comment.status = 'visible'
      or (p_comment.author_id = p_viewer and p_comment.status = any (array['auto_hidden', 'hidden']))
$$;

REVOKE ALL ON FUNCTION private.fc_stories_can_see_comment(p_comment public.story_comments, p_viewer uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_can_see_comment(p_comment public.story_comments, p_viewer uuid) is '
domain: stories
primary_entity: comment
purpose: Decide whether a reader sees a comment: visible ones, and their own hidden ones (STY-36, STY-37)
reads: none
writes: none
access: internal
sync_impact: none
';
