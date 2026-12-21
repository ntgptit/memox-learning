-- Copy of supabase/schemas/public/functions/stories/fc_stories_list_comments.sql (WBS 21.12).
-- One page of the comments on a paragraph (or the whole chapter when p_paragraph_id is null), newest root first, 20 a page, each root
-- with its replies oldest first (STY-32, STY-40). A deleted root stays as a placeholder while it has replies the reader sees (STY-33).
CREATE OR REPLACE FUNCTION public.fc_stories_list_comments(p_chapter_id uuid, p_paragraph_id uuid, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_items jsonb;
  v_has_more boolean;
begin
  if v_user is null then
    raise exception 'sign in to read comments' using errcode = '42501';
  end if;
  perform private.fc_stories_assert_comment_target(p_chapter_id, p_paragraph_id);

  with roots as (
    select c, row_number() over (order by c.created_at desc, c.id desc) as n
    from public.story_comments c
    where c.chapter_id = p_chapter_id and c.paragraph_id is not distinct from p_paragraph_id and c.parent_id is null
      and (p_before is null or c.created_at < p_before)
      and (private.fc_stories_can_see_comment(c, v_user)
           or (c.status = 'deleted' and exists (
                 select 1 from public.story_comments r where r.parent_id = c.id and private.fc_stories_can_see_comment(r, v_user))))
    order by c.created_at desc, c.id desc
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

  return jsonb_build_object('items', v_items, 'has_more', coalesce(v_has_more, false));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_list_comments(p_chapter_id uuid, p_paragraph_id uuid, p_before timestamp with time zone, p_limit integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_list_comments(p_chapter_id uuid, p_paragraph_id uuid, p_before timestamp with time zone, p_limit integer) TO authenticated;

comment on function public.fc_stories_list_comments(p_chapter_id uuid, p_paragraph_id uuid, p_before timestamp with time zone, p_limit integer) is '
domain: stories
primary_entity: comment
purpose: List a page of a paragraph''s (or chapter''s) comments with their replies, newest root first (STY-32, STY-40)
reads: story_comments, story_chapters, stories, story_paragraphs, user_profiles, user_avatars, story_comment_reports
writes: none
access: authenticated
sync_impact: none
';
