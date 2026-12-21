-- Posts the caller's comment on a published story, chapter, or paragraph (STY-30..STY-34). Idempotent by id, so a retry
-- after a lost answer returns the saved comment. A reply to a reply is stored on its root (STY-32).
CREATE OR REPLACE FUNCTION public.fc_stories_add_comment(
  p_id uuid,
  p_chapter_id uuid,
  p_paragraph_id uuid,
  p_parent_id uuid,
  p_body text,
  p_story_id uuid DEFAULT NULL::uuid
) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_story uuid;
  v_parent public.story_comments;
  v_parent_id uuid;
  v_row public.story_comments;
begin
  if v_user is null then
    raise exception 'sign in to comment' using errcode = '42501';
  end if;
  if p_id is null then
    raise exception 'a comment id is required' using errcode = '22023';
  end if;
  -- One poster at a time per account, so two sends cannot both slip under the rate limit.
  perform pg_advisory_xact_lock(hashtext('story_comment:' || v_user::text));

  select * into v_row from public.story_comments where id = p_id;
  if found then
    if v_row.author_id is distinct from v_user then
      raise exception 'comment id already in use' using errcode = '42501';
    end if;
    return private.fc_stories_build_comment(v_row, v_user) || jsonb_build_object('replies', '[]'::jsonb);
  end if;

  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
    raise exception 'a comment has 1 to 1000 characters' using errcode = '22023';
  end if;
  v_story := private.fc_stories_assert_comment_target(p_story_id, p_chapter_id, p_paragraph_id);
  perform private.fc_stories_assert_comment_allowed(v_user);
  if (select count(*) from public.story_comments
       where author_id = v_user and created_at > clock_timestamp() - interval '1 minute')
       >= public.fc_stories_get_limit('stories.comment_rate_per_minute', 10)
     or (select count(*) from public.story_comments
          where author_id = v_user and created_at > clock_timestamp() - interval '1 day')
       >= public.fc_stories_get_limit('stories.comment_rate_per_day', 200) then
    raise exception 'too many comments, try again later' using errcode = 'SC002';
  end if;

  if p_parent_id is not null then
    select * into v_parent from public.story_comments
    where id = p_parent_id
      and story_id = v_story
      and chapter_id is not distinct from p_chapter_id
      and paragraph_id is not distinct from p_paragraph_id;
    if not found or not private.fc_stories_can_see_comment(v_parent, v_user) then
      raise exception 'unknown comment' using errcode = '22023';
    end if;
    v_parent_id := coalesce(v_parent.parent_id, v_parent.id);
  end if;

  insert into public.story_comments (id, story_id, chapter_id, paragraph_id, parent_id, author_id, body, created_at)
  values (p_id, v_story, p_chapter_id, p_paragraph_id, v_parent_id, v_user, v_body, clock_timestamp())
  returning * into v_row;
  perform private.fc_stories_notify_comment_reply(v_row);

  return private.fc_stories_build_comment(v_row, v_user) || jsonb_build_object('replies', '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_add_comment(p_id uuid, p_chapter_id uuid, p_paragraph_id uuid, p_parent_id uuid, p_body text, p_story_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_add_comment(p_id uuid, p_chapter_id uuid, p_paragraph_id uuid, p_parent_id uuid, p_body text, p_story_id uuid) TO authenticated;

comment on function public.fc_stories_add_comment(p_id uuid, p_chapter_id uuid, p_paragraph_id uuid, p_parent_id uuid, p_body text, p_story_id uuid) is '
domain: stories
primary_entity: comment
purpose: Post the caller''s comment or reply on a published story, chapter, or paragraph (idempotent by id; a reply to a reply goes to its root; notifies root writer, STY-46). Errors: SC001 banned, SC002 too many comments, 22023 unknown target or comment
reads: story_comments, story_chapters, stories, story_paragraphs, story_comment_bans, app_settings
writes: story_comments, notifications
access: authenticated
sync_impact: none
';
