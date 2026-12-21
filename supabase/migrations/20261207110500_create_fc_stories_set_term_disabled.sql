-- Turn a wrong deck match off or back on (WBS 21.9, stories.md AC-ST09).

CREATE OR REPLACE FUNCTION public.fc_stories_set_term_disabled(p_id uuid, p_is_disabled boolean) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_term public.story_glossary_terms;
begin
  perform public.fc_accounts_assert_content_editor();
  if p_is_disabled is null then
    raise exception 'say whether the match is turned off' using errcode = '22023';
  end if;
  select g.* into v_term from public.story_glossary_terms g join public.story_chapters c on c.id = g.chapter_id
  where g.id = p_id and g.source = 'deck' and g.deleted_at is null and c.deleted_at is null for update of g;
  if not found then
    raise exception 'unknown deck match' using errcode = '22023';
  end if;
  if v_term.is_disabled = p_is_disabled then
    return false;
  end if;
  update public.story_glossary_terms set is_disabled = p_is_disabled where id = p_id;
  perform public.fc_admin_write_audit('content.story_term_disabled_changed', 'story_chapter', v_term.chapter_id::text,
    jsonb_build_object('term_id', p_id, 'is_disabled', v_term.is_disabled), jsonb_build_object('term_id', p_id, 'is_disabled', p_is_disabled));
  return true;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_set_term_disabled(p_id uuid, p_is_disabled boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_set_term_disabled(p_id uuid, p_is_disabled boolean) TO authenticated;

comment on function public.fc_stories_set_term_disabled(p_id uuid, p_is_disabled boolean) is '
domain: stories
primary_entity: story_glossary_term
purpose: Turn a wrong deck match off (hidden from learners, kept off on the next match) or back on; true when it changed (AC-ST09)
reads: story_glossary_terms, story_chapters
writes: story_glossary_terms, admin_audit_logs
access: authenticated (content editor)
sync_impact: story_content
';
