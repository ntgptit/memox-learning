-- Copy of supabase/schemas/private/functions/stories/fc_stories_assert_comment_allowed.sql (WBS 21.12).
-- Refuses an account that is banned from commenting (STY-37, AC-ST11): until null is for good, a past until no longer counts.
CREATE OR REPLACE FUNCTION private.fc_stories_assert_comment_allowed(p_user uuid) RETURNS void
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare
  v_until timestamp with time zone;
  v_found boolean;
begin
  select true, b.until into v_found, v_until from public.story_comment_bans b
  where b.user_id = p_user and (b.until is null or b.until > now());
  if v_found then
    raise exception 'commenting is blocked' using errcode = 'SC001', detail = coalesce(v_until::text, '');
  end if;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_assert_comment_allowed(p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_assert_comment_allowed(p_user uuid) is '
domain: stories
primary_entity: comment
purpose: Refuse an account banned from commenting on stories (STY-37). Error SC001, detail = until or empty for good
reads: story_comment_bans
writes: none
access: internal
sync_impact: none
';
