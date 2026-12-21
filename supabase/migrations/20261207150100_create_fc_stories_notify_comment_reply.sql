-- Copy of supabase/schemas/private/functions/stories/fc_stories_notify_comment_reply.sql (WBS 21.14).
-- Tells the writer of a root comment that someone answered it (STY-46). Replies to the same root merge while the notice is unread; nobody is
-- told about their own reply, and a deleted account or a comment no longer visible to its writer gets nothing.
CREATE OR REPLACE FUNCTION private.fc_stories_notify_comment_reply(p_reply public.story_comments) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_root public.story_comments;
  v_story_title text;
begin
  if p_reply.parent_id is null then
    return;
  end if;
  select * into v_root from public.story_comments where id = p_reply.parent_id;
  if not found or v_root.author_id is null or v_root.author_id = p_reply.author_id or v_root.status = 'deleted' then
    return;
  end if;
  select s.title into v_story_title from public.stories s where s.id = v_root.story_id;
  perform public.fc_notifications_create_notification(
    v_root.author_id, 'story.comment_reply',
    jsonb_build_object('story_id', v_root.story_id, 'story_title', v_story_title, 'chapter_id', v_root.chapter_id,
                       'paragraph_id', v_root.paragraph_id, 'comment_id', v_root.id),
    'story_comment', v_root.id,
    'story_comment:' || v_root.id || ':replies');
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_notify_comment_reply(p_reply public.story_comments) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_notify_comment_reply(p_reply public.story_comments) is '
domain: stories
primary_entity: notification
purpose: Notify the writer of a root comment of a reply, merged per root while unread; never for one''s own reply or a deleted comment (STY-46)
reads: story_comments, stories
writes: notifications
access: internal
sync_impact: user_notifications
';
