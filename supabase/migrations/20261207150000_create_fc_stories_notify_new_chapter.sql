-- Copy of supabase/schemas/private/functions/stories/fc_stories_notify_new_chapter.sql (WBS 21.14).
-- Tells every reader who keeps the story in their library that a chapter came out (STY-45, AC-ST04). Chapters published within 30 minutes of
-- the reader's first unread notice merge into it (the count grows); later ones start a new notice. Readers who switched the story group off
-- get nothing (fc_notifications_create_notification). Only a published story notifies; the chapter's first publish is checked by the caller.
CREATE OR REPLACE FUNCTION private.fc_stories_notify_new_chapter(p_chapter_id uuid) RETURNS integer
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
  v_chapter public.story_chapters;
  v_reader uuid;
  v_key text;
  v_sent integer := 0;
begin
  select * into v_chapter from public.story_chapters where id = p_chapter_id;
  select * into v_story from public.stories where id = v_chapter.story_id and status = 'published' and deleted_at is null;
  if not found then
    return 0;
  end if;

  for v_reader in
    select l.user_id from public.user_story_library l where l.story_id = v_story.id and l.deleted_at is null
  loop
    select n.dedupe_key into v_key from public.notifications n
    where n.recipient_id = v_reader and n.kind = 'story.new_chapter' and n.ref_kind = 'story' and n.ref_id = v_story.id
      and n.read_at is null and n.created_at > now() - interval '30 minutes'
    order by n.created_at desc limit 1;
    perform public.fc_notifications_create_notification(
      v_reader, 'story.new_chapter',
      jsonb_build_object('story_id', v_story.id, 'story_title', v_story.title, 'chapter_id', v_chapter.id, 'chapter_title', v_chapter.title),
      'story', v_story.id,
      coalesce(v_key, 'story:' || v_story.id || ':new_chapter:' || v_chapter.id));
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_notify_new_chapter(p_chapter_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_notify_new_chapter(p_chapter_id uuid) is '
domain: stories
primary_entity: notification
purpose: Notify the readers who keep a published story in their library of a new chapter, merging chapters within 30 minutes of the first unread notice (STY-45, AC-ST04)
reads: stories, story_chapters, user_story_library, notifications
writes: notifications
access: internal
sync_impact: user_notifications
';
