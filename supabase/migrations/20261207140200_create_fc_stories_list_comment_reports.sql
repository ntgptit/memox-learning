-- Copy of supabase/schemas/public/functions/stories/fc_stories_list_comment_reports.sql (WBS 21.13).
-- The comment moderation queue (STY-36, STY-37): comments with open reports, the auto-hidden ones first, then the most reported and the
-- most recently reported. Each item carries what an admin needs to decide: the text, where it was written, who wrote it (and whether that
-- account is banned now), and the open reports by reason with their notes.
CREATE OR REPLACE FUNCTION public.fc_stories_list_comment_reports(p_limit integer DEFAULT 50) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(q.item order by q.is_auto_hidden desc, q.open_count desc, q.last_reported_at desc, q.id)
    from (
      select c.id,
             c.status = 'auto_hidden' as is_auto_hidden,
             r.open_count,
             r.last_reported_at,
             jsonb_build_object(
               'id', c.id,
               'body', c.body,
               'status', c.status,
               'paragraph_id', c.paragraph_id,
               'created_at', c.created_at,
               'story_id', s.id,
               'story_title', s.title,
               'chapter_id', ch.id,
               'chapter_position', ch.position,
               'chapter_title', ch.title,
               'author_id', c.author_id,
               'author_name', (select pr.display_name from public.user_profiles pr where pr.user_id = c.author_id),
               'author_banned_until', (select coalesce(b.until, 'infinity'::timestamptz) from public.story_comment_bans b
                                        where b.user_id = c.author_id and (b.until is null or b.until > now())),
               'report_count', r.open_count,
               'reasons', r.reasons,
               'notes', r.notes,
               'last_reported_at', r.last_reported_at) as item
      from public.story_comments c
      join public.stories s on s.id = c.story_id
      join public.story_chapters ch on ch.id = c.chapter_id
      cross join lateral (
        select count(*)::integer as open_count,
               max(rp.created_at) as last_reported_at,
               (select jsonb_object_agg(g.reason, g.n) from (
                  select rp2.reason, count(*) as n from public.story_comment_reports rp2
                  where rp2.comment_id = c.id and rp2.resolved_at is null group by rp2.reason) g) as reasons,
               coalesce((select jsonb_agg(n.note order by n.created_at desc) from (
                  select rp3.note, rp3.created_at from public.story_comment_reports rp3
                  where rp3.comment_id = c.id and rp3.resolved_at is null and rp3.note is not null
                  order by rp3.created_at desc limit 5) n), '[]'::jsonb) as notes
        from public.story_comment_reports rp
        where rp.comment_id = c.id and rp.resolved_at is null
      ) r
      where c.status in ('visible', 'auto_hidden')
        and r.open_count > 0
      order by c.status = 'auto_hidden' desc, r.open_count desc, r.last_reported_at desc, c.id
      limit v_limit
    ) q
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_list_comment_reports(p_limit integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_list_comment_reports(p_limit integer) TO authenticated;

comment on function public.fc_stories_list_comment_reports(p_limit integer) is '
domain: stories
primary_entity: comment
purpose: The comment moderation queue for admins: comments with open reports, auto-hidden first, with reasons, notes and the writer''s ban (STY-36, STY-37). Error 42501 not an admin
reads: story_comments, story_comment_reports, story_comment_bans, stories, story_chapters, user_profiles
writes: none
access: authenticated (admin)
sync_impact: none
';
