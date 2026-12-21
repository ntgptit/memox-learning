-- Toggles the caller's like on a visible story, chapter, or paragraph comment and returns the updated count and state.
CREATE OR REPLACE FUNCTION public.fc_stories_toggle_comment_like(p_comment_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_row public.story_comments;
  v_liked boolean;
  v_count integer;
begin
  if v_user is null then
    raise exception 'sign in to like comments' using errcode = '42501';
  end if;
  select * into v_row from public.story_comments where id = p_comment_id and status = 'visible';
  if not found then
    raise exception 'unknown comment' using errcode = '22023';
  end if;
  perform private.fc_stories_assert_comment_target(v_row.story_id, v_row.chapter_id, v_row.paragraph_id);

  delete from public.story_comment_likes where comment_id = p_comment_id and user_id = v_user;
  if found then
    v_liked := false;
  else
    insert into public.story_comment_likes (comment_id, user_id) values (p_comment_id, v_user)
    on conflict (comment_id, user_id) do nothing;
    v_liked := true;
  end if;

  select count(*)::integer into v_count from public.story_comment_likes where comment_id = p_comment_id;
  return jsonb_build_object('like_count', v_count, 'is_liked', v_liked);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_toggle_comment_like(p_comment_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_toggle_comment_like(p_comment_id uuid) TO authenticated;

comment on function public.fc_stories_toggle_comment_like(p_comment_id uuid) is '
domain: stories
primary_entity: comment
purpose: Toggle the caller''s like on a visible story, chapter, or paragraph comment and return like_count and is_liked. Errors: 42501 signed out, 22023 unknown or hidden/deleted comment
reads: story_comments, story_chapters, stories, story_paragraphs, story_comment_likes
writes: story_comment_likes
access: authenticated
sync_impact: none
';
