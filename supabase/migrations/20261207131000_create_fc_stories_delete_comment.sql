-- Copy of supabase/schemas/public/functions/stories/fc_stories_delete_comment.sql (WBS 21.12).
-- The writer removes their own comment (STY-33): a soft delete, so its replies stay under a "deleted" placeholder. Deleting twice is not an error.
CREATE OR REPLACE FUNCTION public.fc_stories_delete_comment(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'sign in to comment' using errcode = '42501';
  end if;
  if not exists (select 1 from public.story_comments where id = p_id and author_id = v_user) then
    raise exception 'unknown comment' using errcode = '22023';
  end if;
  update public.story_comments set status = 'deleted' where id = p_id and status <> 'deleted';
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_delete_comment(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_delete_comment(p_id uuid) TO authenticated;

comment on function public.fc_stories_delete_comment(p_id uuid) is '
domain: stories
primary_entity: comment
purpose: Soft-delete the caller''s own comment; replies stay under a placeholder (STY-33). Error 22023 unknown comment
reads: story_comments
writes: story_comments
access: authenticated
sync_impact: none
';
