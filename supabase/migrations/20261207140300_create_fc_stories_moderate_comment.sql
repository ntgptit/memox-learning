-- Copy of supabase/schemas/public/functions/stories/fc_stories_moderate_comment.sql (WBS 21.13).
-- An admin decides on a comment (STY-37): keep (clears the open reports and undoes an automatic hide), hide (with a reason the writer sees;
-- the writer is notified, STY-38) or delete. Every decision resolves the open reports and is audited. Repeating a decision changes nothing.
CREATE OR REPLACE FUNCTION public.fc_stories_moderate_comment(p_id uuid, p_action text, p_reason text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_admin uuid := (select auth.uid());
  v_reason text := nullif(btrim(coalesce(p_reason, ''), E' \t\r\n'), '');
  v_row public.story_comments;
  v_status text;
  v_story_title text;
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_action is null or p_action <> all (array['keep', 'hide', 'delete']) then
    raise exception 'unknown moderation action' using errcode = '22023';
  end if;
  if p_action = 'hide' and v_reason is null then
    raise exception 'a reason is required to hide a comment' using errcode = '22023';
  end if;
  if char_length(coalesce(v_reason, '')) > 500 then
    raise exception 'a reason has at most 500 characters' using errcode = '22023';
  end if;
  select * into v_row from public.story_comments where id = p_id for update;
  if not found or v_row.status = 'deleted' then
    raise exception 'unknown comment' using errcode = '22023';
  end if;

  v_status := case p_action when 'keep' then 'visible' when 'hide' then 'hidden' else 'deleted' end;
  update public.story_comment_reports set resolved_at = now(), resolved_by = v_admin
   where comment_id = p_id and resolved_at is null;
  if v_row.status = v_status and v_row.report_count = 0 and v_row.hidden_reason is not distinct from (case when p_action = 'hide' then v_reason end) then
    return;
  end if;

  update public.story_comments
     set status = v_status,
         report_count = 0,
         hidden_reason = case when p_action = 'hide' then v_reason end
   where id = p_id;
  perform public.fc_admin_write_audit(
    'story.comment_' || case p_action when 'keep' then 'kept' when 'hide' then 'hidden' else 'deleted' end,
    'story_comment', p_id::text,
    jsonb_build_object('status', v_row.status, 'report_count', v_row.report_count, 'hidden_reason', v_row.hidden_reason),
    jsonb_build_object('status', v_status, 'author_id', v_row.author_id),
    v_reason);

  -- STY-38: the writer learns their comment was hidden (once per hide; not for a reason change on an already hidden comment).
  if p_action = 'hide' and v_row.status <> 'hidden' and v_row.author_id is not null then
    select s.title into v_story_title from public.stories s where s.id = v_row.story_id;
    perform public.fc_notifications_create_notification(
      v_row.author_id, 'story.comment_hidden',
      jsonb_build_object('story_id', v_row.story_id, 'story_title', v_story_title, 'chapter_id', v_row.chapter_id, 'comment_id', p_id),
      'story_comment', p_id);
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_moderate_comment(p_id uuid, p_action text, p_reason text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_moderate_comment(p_id uuid, p_action text, p_reason text) TO authenticated;

comment on function public.fc_stories_moderate_comment(p_id uuid, p_action text, p_reason text) is '
domain: stories
primary_entity: comment
purpose: An admin keeps, hides (reason required; the writer is notified with story.comment_hidden) or deletes a comment; resolves its open reports; audited (STY-37, STY-38). Errors: 42501 not an admin, 22023 unknown comment, action or missing reason
reads: story_comments, stories
writes: story_comments, story_comment_reports, admin_audit_logs, notifications
access: authenticated (admin)
sync_impact: user_notifications
';
