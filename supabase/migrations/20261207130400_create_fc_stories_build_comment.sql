-- Copy of supabase/schemas/private/functions/stories/fc_stories_build_comment.sql (WBS 21.12).
-- One comment as a reader receives it (STY-33, STY-39): writer's display name and avatar (never the e-mail), labels, and nothing of a
-- deleted comment but its place. The hide reason goes only to the writer.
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
    'created_at', p_comment.created_at)
$$;

REVOKE ALL ON FUNCTION private.fc_stories_build_comment(p_comment public.story_comments, p_viewer uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_build_comment(p_comment public.story_comments, p_viewer uuid) is '
domain: stories
primary_entity: comment
purpose: Shape one comment for a reader: display name and avatar, labels, no body once deleted, hide reason only to the writer (STY-33, STY-39)
reads: user_profiles, user_avatars, story_comment_reports
writes: none
access: internal
sync_impact: none
';
