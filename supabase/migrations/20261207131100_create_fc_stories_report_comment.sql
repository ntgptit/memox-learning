-- Copy of supabase/schemas/public/functions/stories/fc_stories_report_comment.sql (WBS 21.12).
-- A reader reports someone else's comment, once (STY-35). Reaching the report threshold hides it from other readers until an admin
-- reviews it (STY-36); its writer still sees it, labelled.
CREATE OR REPLACE FUNCTION public.fc_stories_report_comment(p_id uuid, p_reason text, p_note text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_note text := nullif(btrim(coalesce(p_note, ''), E' \t\r\n'), '');
  v_row public.story_comments;
begin
  if v_user is null then
    raise exception 'sign in to report' using errcode = '42501';
  end if;
  if p_reason is null or p_reason <> all (array['spam', 'abuse', 'spoiler', 'other']) then
    raise exception 'unknown report reason' using errcode = '22023';
  end if;
  if (p_reason = 'other' and v_note is null) or char_length(coalesce(v_note, '')) > 500 then
    raise exception 'a report note has 1 to 500 characters' using errcode = '22023';
  end if;
  select * into v_row from public.story_comments where id = p_id and status = 'visible' for update;
  if not found then
    raise exception 'unknown comment' using errcode = '22023';
  end if;
  perform private.fc_stories_assert_comment_target(v_row.chapter_id, v_row.paragraph_id);
  if v_row.author_id = v_user then
    raise exception 'a comment cannot be reported by its writer' using errcode = '22023';
  end if;

  insert into public.story_comment_reports (comment_id, reporter_id, reason, note) values (p_id, v_user, p_reason, v_note)
  on conflict (comment_id, reporter_id) do nothing;
  if not found then
    raise exception 'already reported' using errcode = 'SC003';
  end if;

  update public.story_comments
     set report_count = report_count + 1,
         status = case when report_count + 1 >= public.fc_stories_get_limit('stories.comment_report_threshold', 3)
                       then 'auto_hidden' else status end
   where id = p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_report_comment(p_id uuid, p_reason text, p_note text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_report_comment(p_id uuid, p_reason text, p_note text) TO authenticated;

comment on function public.fc_stories_report_comment(p_id uuid, p_reason text, p_note text) is '
domain: stories
primary_entity: comment
purpose: Report another reader''s visible comment once; at the report threshold the comment is hidden from others (STY-35, STY-36). Errors: SC003 already reported, 22023 unknown comment, reason or own comment
reads: story_comments, story_chapters, stories, story_paragraphs, app_settings
writes: story_comment_reports, story_comments
access: authenticated
sync_impact: none
';
