-- Copy of supabase/schemas/public/functions/stories/fc_stories_ban_commenter.sql (WBS 21.13).
-- An admin bans an account from commenting on stories until a time ('infinity' = for good) with a reason, or lifts the ban (null)
-- (STY-37). Audited; repeating the same ban changes nothing.
CREATE OR REPLACE FUNCTION public.fc_stories_ban_commenter(p_user_id uuid, p_until timestamp with time zone, p_reason text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_admin uuid := (select auth.uid());
  v_reason text := nullif(btrim(coalesce(p_reason, ''), E' \t\r\n'), '');
  v_until timestamp with time zone := case when p_until = 'infinity'::timestamptz then null else p_until end;
  v_old public.story_comment_bans;
  v_active boolean;
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'a user is required' using errcode = '22023';
  end if;
  if p_until is not null and v_reason is null then
    raise exception 'a reason is required to ban' using errcode = '22023';
  end if;
  if char_length(coalesce(v_reason, '')) > 500 then
    raise exception 'a reason has at most 500 characters' using errcode = '22023';
  end if;
  if p_until is not null and p_until <> 'infinity'::timestamptz and p_until <= now() then
    raise exception 'the end of a ban must be in the future' using errcode = '22023';
  end if;
  if p_user_id = v_admin then
    raise exception 'an admin cannot ban their own account' using errcode = '22023';
  end if;

  select * into v_old from public.story_comment_bans where user_id = p_user_id for update;
  v_active := found and (v_old.until is null or v_old.until > now());

  if p_until is null then
    if not v_active then
      delete from public.story_comment_bans where user_id = p_user_id;
      return;
    end if;
    delete from public.story_comment_bans where user_id = p_user_id;
    perform public.fc_admin_write_audit('story.commenter_unbanned', 'user', p_user_id::text,
      jsonb_build_object('until', coalesce(v_old.until, 'infinity'::timestamptz)), null, v_reason);
    return;
  end if;

  if v_active and v_old.until is not distinct from v_until and v_old.reason = v_reason then
    return;
  end if;
  insert into public.story_comment_bans (user_id, until, reason, created_by) values (p_user_id, v_until, v_reason, v_admin)
  on conflict (user_id) do update set until = excluded.until, reason = excluded.reason, created_by = excluded.created_by;
  perform public.fc_admin_write_audit('story.commenter_banned', 'user', p_user_id::text,
    case when v_active then jsonb_build_object('until', coalesce(v_old.until, 'infinity'::timestamptz)) end,
    jsonb_build_object('until', p_until), v_reason);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_ban_commenter(p_user_id uuid, p_until timestamp with time zone, p_reason text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_ban_commenter(p_user_id uuid, p_until timestamp with time zone, p_reason text) TO authenticated;

comment on function public.fc_stories_ban_commenter(p_user_id uuid, p_until timestamp with time zone, p_reason text) is '
domain: stories
primary_entity: comment_ban
purpose: An admin bans an account from commenting on stories until a time (infinity = for good; reason required) or lifts the ban (null); audited (STY-37). Errors: 42501 not an admin, 22023 missing user or reason, past end, own account
reads: story_comment_bans
writes: story_comment_bans, admin_audit_logs
access: authenticated (admin)
sync_impact: none
';
