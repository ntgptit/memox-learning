-- One page of the comments on a story (p_chapter_id is null), a chapter (p_paragraph_id is null), or a paragraph, sorted newest or
-- popular, 20 a page, each root with its replies oldest first (STY-32, STY-40). A deleted root stays as a placeholder while it has replies.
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
