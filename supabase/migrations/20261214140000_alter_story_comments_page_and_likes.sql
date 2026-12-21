-- Story-level bottom-of-page comments, comment likes, and popular sorting (docs/plans/2026-12-14-story-page-comments.md).
-- Allows chapter_id to be NULL on story_comments for story-level comments (paragraph_id must also be NULL), adds story_comment_likes
-- with private access through fc_stories_toggle_comment_like, extends list/add/report/moderation RPCs.
-- Rollback plan: drop function public.fc_stories_toggle_comment_like(uuid); drop table public.story_comment_likes; delete story-level comments and restore NOT NULL on story_comments.chapter_id and prior RPC definitions.

ALTER TABLE public.story_comments
  ALTER COLUMN chapter_id DROP NOT NULL;

ALTER TABLE public.story_comments
  ADD CONSTRAINT story_comments_chapter_or_story_check
  CHECK (chapter_id IS NOT NULL OR paragraph_id IS NULL);

CREATE INDEX idx_story_comments__story_root_created
  ON public.story_comments USING btree (story_id, created_at DESC)
  WHERE chapter_id IS NULL AND paragraph_id IS NULL AND parent_id IS NULL;

CREATE TABLE public.story_comment_likes (
  comment_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT story_comment_likes_pkey PRIMARY KEY (comment_id, user_id),
  CONSTRAINT story_comment_likes_comment_id_fkey FOREIGN KEY (comment_id) REFERENCES public.story_comments (id) ON DELETE CASCADE,
  CONSTRAINT story_comment_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE
);

COMMENT ON TABLE public.story_comment_likes IS 'One like per learner and visible story comment. Read and written only through fc_stories_* routines.';

CREATE INDEX idx_story_comment_likes__user_id
  ON public.story_comment_likes USING btree (user_id);

ALTER TABLE public.story_comment_likes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.story_comment_likes FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.fc_stories_assert_comment_target(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid) RETURNS uuid
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare
  v_story uuid;
begin
  if p_chapter_id is null then
    if p_paragraph_id is not null then
      raise exception 'unknown paragraph' using errcode = '22023';
    end if;
    select s.id into v_story from public.stories s
    where s.id = p_story_id and s.status = 'published' and s.deleted_at is null;
    if v_story is null then
      raise exception 'unknown story' using errcode = '22023';
    end if;
    return v_story;
  end if;

  select c.story_id into v_story from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_chapter_id and c.status = 'published' and c.deleted_at is null and s.status = 'published' and s.deleted_at is null;
  if v_story is null or (p_story_id is not null and v_story <> p_story_id) then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  if p_paragraph_id is not null
     and not exists (select 1 from public.story_paragraphs p where p.id = p_paragraph_id and p.chapter_id = p_chapter_id and p.deleted_at is null) then
    raise exception 'unknown paragraph' using errcode = '22023';
  end if;
  return v_story;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_assert_comment_target(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_assert_comment_target(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid) is '
domain: stories
primary_entity: comment
purpose: Check that a published story, chapter, or paragraph is open to comments and return its story id (STY-31, ST10)
reads: story_chapters, stories, story_paragraphs
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION private.fc_stories_build_comment(p_comment public.story_comments, p_viewer uuid) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_comment.id,
    'parent_id', p_comment.parent_id,
    'paragraph_id', p_comment.paragraph_id,
    'status', p_comment.status,
    'body', case when p_comment.status = 'deleted' then null else p_comment.body end,
    'hidden_reason', case when p_comment.author_id = p_viewer and p_comment.status = 'hidden' then p_comment.hidden_reason end,
    'is_own', coalesce(p_comment.author_id = p_viewer, false),
    'is_edited', p_comment.edited_at is not null,
    'author_deleted', p_comment.author_id is null,
    'author_name', case when p_comment.status = 'deleted' then null
                        else (select pr.display_name from public.user_profiles pr where pr.user_id = p_comment.author_id) end,
    'author_avatar_asset_id', case when p_comment.status = 'deleted' then null
                        else (select av.asset_id from public.user_avatars av where av.user_id = p_comment.author_id) end,
    'has_reported', exists (select 1 from public.story_comment_reports r where r.comment_id = p_comment.id and r.reporter_id = p_viewer),
    'like_count', case when p_comment.status = 'deleted' then 0
                       else (select count(*)::integer from public.story_comment_likes l where l.comment_id = p_comment.id) end,
    'is_liked', case when p_comment.status = 'deleted' then false
                     else exists (select 1 from public.story_comment_likes l where l.comment_id = p_comment.id and l.user_id = p_viewer) end,
    'created_at', p_comment.created_at)
$$;

REVOKE ALL ON FUNCTION private.fc_stories_build_comment(p_comment public.story_comments, p_viewer uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_build_comment(p_comment public.story_comments, p_viewer uuid) is '
domain: stories
primary_entity: comment
purpose: Shape one comment for a reader: display name and avatar, like count and state, labels, no body once deleted, hide reason only to the writer (STY-33, STY-39)
reads: user_profiles, user_avatars, story_comment_reports, story_comment_likes
writes: none
access: internal
sync_impact: none
';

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

DROP FUNCTION IF EXISTS public.fc_stories_list_comments(uuid, uuid, timestamp with time zone, integer);

CREATE OR REPLACE FUNCTION public.fc_stories_list_comments(
  p_chapter_id uuid,
  p_paragraph_id uuid DEFAULT NULL::uuid,
  p_before timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_limit integer DEFAULT 20,
  p_story_id uuid DEFAULT NULL::uuid,
  p_sort text DEFAULT 'newest'::text,
  p_before_likes integer DEFAULT NULL::integer,
  p_before_id uuid DEFAULT NULL::uuid
) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_sort text := case when p_sort = 'popular' then 'popular' else 'newest' end;
  v_story uuid;
  v_items jsonb;
  v_has_more boolean;
  v_total integer;
begin
  if v_user is null then
    raise exception 'sign in to read comments' using errcode = '42501';
  end if;
  v_story := private.fc_stories_assert_comment_target(p_story_id, p_chapter_id, p_paragraph_id);

  select count(*)::integer into v_total
  from public.story_comments c
  where c.story_id = v_story
    and c.chapter_id is not distinct from p_chapter_id
    and c.paragraph_id is not distinct from p_paragraph_id
    and private.fc_stories_can_see_comment(c, v_user);

  with base as (
    select c,
           case when c.status = 'deleted' then 0
                else (select count(*)::integer from public.story_comment_likes l where l.comment_id = c.id) end as like_count
    from public.story_comments c
    where c.story_id = v_story
      and c.chapter_id is not distinct from p_chapter_id
      and c.paragraph_id is not distinct from p_paragraph_id
      and c.parent_id is null
      and (private.fc_stories_can_see_comment(c, v_user)
           or (c.status = 'deleted' and exists (
                 select 1 from public.story_comments r where r.parent_id = c.id and private.fc_stories_can_see_comment(r, v_user))))
  ),
  roots as (
    select b.c,
           row_number() over (
             order by
               case when v_sort = 'popular' then b.like_count else 0 end desc,
               (b.c).created_at desc,
               (b.c).id desc
           ) as n
    from base b
    where (
      v_sort = 'newest' and (
        p_before is null
        or (b.c).created_at < p_before
        or (p_before_id is not null and (b.c).created_at = p_before and (b.c).id < p_before_id)
      )
    ) or (
      v_sort = 'popular' and (
        p_before is null or p_before_likes is null or p_before_id is null
        or b.like_count < p_before_likes
        or (b.like_count = p_before_likes and (
              (b.c).created_at < p_before
              or ((b.c).created_at = p_before and (b.c).id < p_before_id)
           ))
      )
    )
    order by
      case when v_sort = 'popular' then b.like_count else 0 end desc,
      (b.c).created_at desc,
      (b.c).id desc
    limit v_limit + 1
  )
  select coalesce(jsonb_agg(
           private.fc_stories_build_comment(roots.c, v_user) || jsonb_build_object('replies', coalesce((
             select jsonb_agg(private.fc_stories_build_comment(r, v_user) order by r.created_at, r.id)
             from public.story_comments r where r.parent_id = (roots.c).id and private.fc_stories_can_see_comment(r, v_user)), '[]'::jsonb))
           order by roots.n) filter (where roots.n <= v_limit), '[]'::jsonb),
         count(*) > v_limit
    into v_items, v_has_more
  from roots;

  return jsonb_build_object('items', v_items, 'has_more', coalesce(v_has_more, false), 'total_count', coalesce(v_total, 0));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_list_comments(p_chapter_id uuid, p_paragraph_id uuid, p_before timestamp with time zone, p_limit integer, p_story_id uuid, p_sort text, p_before_likes integer, p_before_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_list_comments(p_chapter_id uuid, p_paragraph_id uuid, p_before timestamp with time zone, p_limit integer, p_story_id uuid, p_sort text, p_before_likes integer, p_before_id uuid) TO authenticated;

comment on function public.fc_stories_list_comments(p_chapter_id uuid, p_paragraph_id uuid, p_before timestamp with time zone, p_limit integer, p_story_id uuid, p_sort text, p_before_likes integer, p_before_id uuid) is '
domain: stories
primary_entity: comment
purpose: List a page of comments on a story, chapter, or paragraph with replies, total count, and newest/popular sort (STY-32, STY-40)
reads: story_comments, story_comment_likes, story_chapters, stories, story_paragraphs, user_profiles, user_avatars, story_comment_reports
writes: none
access: authenticated
sync_impact: none
';

DROP FUNCTION IF EXISTS public.fc_stories_add_comment(uuid, uuid, uuid, uuid, text);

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
  perform private.fc_stories_assert_comment_target(v_row.story_id, v_row.chapter_id, v_row.paragraph_id);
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

CREATE OR REPLACE FUNCTION public.fc_stories_list_comment_reports(p_limit integer DEFAULT 50) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
begin
  if not (select public.fc_accounts_check_permission('stories.moderate')) then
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
      left join public.story_chapters ch on ch.id = c.chapter_id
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

CREATE OR REPLACE FUNCTION public.fc_stories_count_chapter_comments(p_chapter_id uuid) RETURNS TABLE(paragraph_id uuid, comment_count integer)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if (select auth.uid()) is null then
    raise exception 'sign in to read comments' using errcode = '42501';
  end if;
  perform private.fc_stories_assert_comment_target(null, p_chapter_id, null);
  return query
    select c.paragraph_id, count(*)::integer
    from public.story_comments c
    left join public.story_paragraphs p on p.id = c.paragraph_id
    where c.chapter_id = p_chapter_id and c.status = 'visible' and (c.paragraph_id is null or p.deleted_at is null)
    group by c.paragraph_id;
end;
$$;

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
  perform private.fc_stories_assert_comment_target(v_row.story_id, v_row.chapter_id, v_row.paragraph_id);
  perform private.fc_stories_assert_comment_allowed(v_user);
  if v_row.body <> v_body then
    update public.story_comments set body = v_body, edited_at = now() where id = p_id returning * into v_row;
  end if;
  return private.fc_stories_build_comment(v_row, v_user);
end;
$$;

DROP FUNCTION IF EXISTS private.fc_stories_assert_comment_target(uuid, uuid);
