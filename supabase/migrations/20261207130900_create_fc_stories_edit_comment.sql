-- Copy of supabase/schemas/public/functions/stories/fc_stories_edit_comment.sql (WBS 21.12).
-- The writer changes the text of their own comment (STY-33): marked edited, status kept (an edit does not lift a hide).
CREATE OR REPLACE FUNCTION public.fc_stories_edit_comment(p_id uuid, p_body text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_row public.story_comments;
begin
  if v_user is null then
    raise exception 'sign in to comment' using errcode = '42501';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
    raise exception 'a comment has 1 to 1000 characters' using errcode = '22023';
  end if;
  select * into v_row from public.story_comments where id = p_id and author_id = v_user and status <> 'deleted' for update;
  if not found then
    raise exception 'unknown comment' using errcode = '22023';
  end if;
  perform private.fc_stories_assert_comment_target(v_row.chapter_id, v_row.paragraph_id);
  perform private.fc_stories_assert_comment_allowed(v_user);
  if v_row.body <> v_body then
    update public.story_comments set body = v_body, edited_at = now() where id = p_id returning * into v_row;
  end if;
  return private.fc_stories_build_comment(v_row, v_user);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_edit_comment(p_id uuid, p_body text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_edit_comment(p_id uuid, p_body text) TO authenticated;

comment on function public.fc_stories_edit_comment(p_id uuid, p_body text) is '
domain: stories
primary_entity: comment
purpose: Change the text of the caller''s own comment and mark it edited (STY-33). Errors: SC001 banned, 22023 unknown comment
reads: story_comments, story_chapters, stories, story_paragraphs, story_comment_bans
writes: story_comments
access: authenticated
sync_impact: none
';
