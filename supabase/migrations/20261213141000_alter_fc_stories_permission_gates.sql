-- P5 5a-2: the gates of the stories routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_stories_ban_commenter, fc_stories_delete_chapter, fc_stories_delete_story, fc_stories_find_deck_cards, fc_stories_get_chapter_editor, fc_stories_get_story_editor, fc_stories_list_comment_reports, fc_stories_list_stories_editor, fc_stories_moderate_comment, fc_stories_move_chapter, fc_stories_publish_draft_chapters, fc_stories_save_chapter, fc_stories_save_chapter_content, fc_stories_save_story, fc_stories_set_chapter_status, fc_stories_set_story_decks, fc_stories_set_story_illustration, fc_stories_set_story_status, fc_stories_set_term_disabled.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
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
  if not (select public.fc_accounts_check_permission('stories.moderate')) then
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

CREATE OR REPLACE FUNCTION public.fc_stories_delete_chapter(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_id and c.deleted_at is null and s.deleted_at is null for update of s;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  -- Like a story (STY-08): a chapter learners never saw goes for good; one they saw is kept with its comments and positions.
  if v_chapter.first_published_at is null then
    delete from public.story_chapters where id = p_id;
  end if;
  if v_chapter.first_published_at is not null then
    update public.story_chapters set status = 'hidden', deleted_at = now() where id = p_id;
  end if;
  perform public.fc_stories_renumber_chapters(v_chapter.story_id);
  perform public.fc_admin_write_audit('content.story_chapter_deleted', 'story_chapter', p_id::text,
    jsonb_build_object('title', v_chapter.title, 'status', v_chapter.status), null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_delete_chapter(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_delete_chapter(p_id uuid) TO authenticated;

comment on function public.fc_stories_delete_chapter(p_id uuid) is '
domain: stories
primary_entity: story_chapter
purpose: Delete a chapter: for good when it was never published, otherwise soft; renumber the rest
reads: stories, story_chapters
writes: story_chapters, story_paragraphs, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content
';

CREATE OR REPLACE FUNCTION public.fc_stories_delete_story(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  select * into v_story from public.stories s where s.id = p_id and s.deleted_at is null for update;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  -- STY-08: a story learners never saw goes for good; one they saw is kept (library rows, comments) and can be restored.
  if v_story.first_published_at is null then
    delete from public.stories where id = p_id;
  end if;
  if v_story.first_published_at is not null then
    update public.stories set status = 'hidden', deleted_at = now() where id = p_id;
  end if;
  perform public.fc_admin_write_audit('content.story_deleted', 'story', p_id::text,
    jsonb_build_object('title', v_story.title, 'status', v_story.status), null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_delete_story(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_delete_story(p_id uuid) TO authenticated;

comment on function public.fc_stories_delete_story(p_id uuid) is '
domain: stories
primary_entity: story
purpose: Delete a story: for good when it was never published, otherwise soft (STY-08)
reads: stories
writes: stories, story_tags, story_chapters, story_paragraphs, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content
';

CREATE OR REPLACE FUNCTION public.fc_stories_find_deck_cards(p_story_id uuid, p_word text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_key text := private.fc_stories_get_term_key(p_word);
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if v_key is null then
    return '[]'::jsonb;
  end if;
  -- STY-60: cards of the linked decks whose front is the word, or starts with it (a Korean word often carries a particle), exact ones first.
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', f.id, 'front', f.first_text, 'meaning', f.second_text, 'transcription', f.first_transcription,
      'part_of_speech_id', f.part_of_speech_id, 'deck_name', f.deck_name, 'language_id', f.language_id) order by f.rank, f.deck_position, f.card_position)
    from (
      select cc.id, cc.first_text, cc.second_text, cc.first_transcription, cc.part_of_speech_id, coalesce(nullif(d.first_name, ''), d.second_name) as deck_name, d.second_language_id as language_id,
        case when private.fc_stories_get_term_key(cc.first_text) = v_key then 0 else 1 end as rank, sd."position" as deck_position, cc."position" as card_position
      from public.story_decks sd join public.curated_decks d on d.id = sd.curated_deck_id join public.curated_cards cc on cc.deck_id = d.id
        join public.stories s on s.id = sd.story_id
      where sd.story_id = p_story_id and s.deleted_at is null and d.status = 'published'
        and (private.fc_stories_get_term_key(cc.first_text) = v_key
          or (char_length(private.fc_stories_get_term_key(cc.first_text)) < char_length(v_key)
            and starts_with(v_key, private.fc_stories_get_term_key(cc.first_text))))
      order by rank, deck_position, card_position
      limit 10) f), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_find_deck_cards(p_story_id uuid, p_word text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_find_deck_cards(p_story_id uuid, p_word text) TO authenticated;

comment on function public.fc_stories_find_deck_cards(p_story_id uuid, p_word text) is '
domain: stories
primary_entity: story_deck
purpose: Up to 10 cards of a story''s linked decks whose front is the word or the start of it, for an editor taking a meaning from a card (STY-60)
reads: stories, story_decks, curated_decks, curated_cards
writes: none
access: authenticated (content editor)
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_stories_get_chapter_editor(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
  v_learnable boolean;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_id and c.deleted_at is null and s.deleted_at is null;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  select s.is_learnable into v_learnable from public.stories s where s.id = v_chapter.story_id;
  return jsonb_build_object(
    'chapter', to_jsonb(v_chapter) - 'deleted_at',
    'is_learnable', v_learnable,
    -- STY-73: the story's languages in order, with each block's translations keyed by language id.
    'translation_languages', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'code', l.code, 'name', l.name) order by sl."position")
      from public.story_translation_languages sl join public.languages l on l.id = sl.language_id where sl.story_id = v_chapter.story_id), '[]'::jsonb),
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'text', p.body ->> 'text', 'marks', coalesce(p.body -> 'marks', '[]'::jsonb),
        'asset_id', p.asset_id, 'caption', p.caption,
        'translations', coalesce((
          select jsonb_object_agg(t.language_id::text, t.body) from public.story_paragraph_translations t
          where t.paragraph_id = p.id and t.deleted_at is null), '{}'::jsonb),
        'terms', coalesce((
          select jsonb_agg(jsonb_build_object('id', g.id, 'start', g.start_offset, 'length', g.char_count, 'meanings', g.meanings,
            'transcription', g.transcription, 'part_of_speech_id', g.part_of_speech_id, 'lemma', g.lemma, 'note', g.note,
            'needs_review', g.needs_review) order by g.start_offset)
          from public.story_glossary_terms g where g.paragraph_id = p.id and g.source = 'manual' and g.deleted_at is null), '[]'::jsonb),
        -- AC-ST09: the server's deck matches, turned-off ones included, for the editor to preview and turn off.
        'deck_terms', coalesce((
          select jsonb_agg(jsonb_build_object('id', g.id, 'start', g.start_offset, 'length', g.char_count, 'meanings', g.meanings,
            'transcription', g.transcription, 'card_id', g.card_id, 'is_disabled', g.is_disabled) order by g.start_offset)
          from public.story_glossary_terms g where g.paragraph_id = p.id and g.source = 'deck' and g.deleted_at is null), '[]'::jsonb)
      ) order by p."position") from public.story_paragraphs p where p.chapter_id = p_id and p.deleted_at is null), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_chapter_editor(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_get_chapter_editor(p_id uuid) TO authenticated;

comment on function public.fc_stories_get_chapter_editor(p_id uuid) is '
domain: stories
primary_entity: story_chapter
purpose: A chapter (any status), whether its story is learnable, and its blocks with their translations and manual marked words in the shape fc_stories_save_chapter_content takes, plus the deck matches to preview, for the editor
reads: stories, story_translation_languages, languages, story_chapters, story_paragraphs, story_paragraph_translations, story_glossary_terms
writes: none
access: authenticated (content editor)
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_stories_get_story_editor(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  select * into v_story from public.stories s where s.id = p_id and s.deleted_at is null;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'story', to_jsonb(v_story) - 'deleted_at' - 'created_by'
      || jsonb_build_object('tag_ids', coalesce((select jsonb_agg(t.tag_id order by t.tag_id) from public.story_tags t where t.story_id = p_id), '[]'::jsonb),
        'translation_language_ids', coalesce((select jsonb_agg(l.language_id order by l."position") from public.story_translation_languages l
          where l.story_id = p_id), '[]'::jsonb)),
    'chapters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'position', c."position", 'title', c.title, 'status', c.status, 'first_published_at', c.first_published_at,
        'word_count', c.word_count, 'updated_at', c.updated_at
      ) order by c."position") from public.story_chapters c where c.story_id = p_id and c.deleted_at is null), '[]'::jsonb),
    -- STY-55, STY-77: the linked decks in order, and the published decks from the text language to any translation language an editor can link.
    'decks', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'name', coalesce(nullif(d.first_name, ''), d.second_name), 'status', d.status, 'language_id', d.second_language_id,
        'card_count', (select count(*) from public.curated_cards cc where cc.deck_id = d.id)) order by sd."position")
      from public.story_decks sd join public.curated_decks d on d.id = sd.curated_deck_id where sd.story_id = p_id), '[]'::jsonb),
    'deck_options', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'name', coalesce(nullif(d.first_name, ''), d.second_name), 'language_id', d.second_language_id,
        'card_count', (select count(*) from public.curated_cards cc where cc.deck_id = d.id)) order by coalesce(nullif(d.first_name, ''), d.second_name), d.id)
      from public.curated_decks d where d.status = 'published' and d.first_language_id = v_story.text_language_id
        and d.second_language_id in (select l.language_id from public.story_translation_languages l where l.story_id = p_id)), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_get_story_editor(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_get_story_editor(p_id uuid) TO authenticated;

comment on function public.fc_stories_get_story_editor(p_id uuid) is '
domain: stories
primary_entity: story
purpose: A story with its tags, every chapter that is not deleted (drafts included), its linked decks and the decks it can link, for the editor
reads: stories, story_tags, story_translation_languages, story_chapters, story_decks, curated_decks, curated_cards
writes: none
access: authenticated (content editor)
sync_impact: none
';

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

CREATE OR REPLACE FUNCTION public.fc_stories_list_stories_editor(p_search text, p_status text, p_limit integer, p_offset integer) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_result jsonb;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  with matching as (
    select s.* from public.stories s
    where s.deleted_at is null
      and (p_status is null or s.status = p_status)
      and (v_search is null or s.title ilike '%' || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%')
  ), page as (
    select m.* from matching m order by m.updated_at desc, m.id
    limit greatest(1, least(coalesce(p_limit, 50), 200)) offset greatest(0, coalesce(p_offset, 0))
  )
  select jsonb_build_object(
    'total', (select count(*) from matching),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', p.title, 'status', p.status, 'is_learnable', p.is_learnable, 'is_completed', p.is_completed,
        'text_language_id', p.text_language_id, 'cover_asset_id', p.cover_asset_id,
        'illustration_key', p.illustration_key, 'updated_at', p.updated_at,
        'chapter_count', (select count(*) from public.story_chapters c where c.story_id = p.id and c.deleted_at is null),
        'published_chapter_count', (select count(*) from public.story_chapters c where c.story_id = p.id and c.deleted_at is null and c.status = 'published')
      ) order by p.updated_at desc, p.id) from page p), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_list_stories_editor(p_search text, p_status text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_list_stories_editor(p_search text, p_status text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_stories_list_stories_editor(p_search text, p_status text, p_limit integer, p_offset integer) is '
domain: stories
primary_entity: story
purpose: Page of stories for the admin list, newest change first, with chapter counts; filter by title and status
reads: stories, story_chapters
writes: none
access: authenticated (content editor)
sync_impact: none
';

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
  if not (select public.fc_accounts_check_permission('stories.moderate')) then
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

CREATE OR REPLACE FUNCTION public.fc_stories_move_chapter(p_id uuid, p_position integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
  v_count integer;
  v_target integer;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  select * into v_chapter from public.story_chapters c where c.id = p_id and c.deleted_at is null;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  perform 1 from public.stories s where s.id = v_chapter.story_id for update;
  select count(*) into v_count from public.story_chapters c where c.story_id = v_chapter.story_id and c.deleted_at is null;
  v_target := greatest(1, least(coalesce(p_position, v_chapter."position"), v_count));
  if v_target = v_chapter."position" then
    return;
  end if;
  update public.story_chapters c
  set "position" = case
    when c.id = p_id then v_target
    when v_target < v_chapter."position" and c."position" >= v_target and c."position" < v_chapter."position" then c."position" + 1
    when v_target > v_chapter."position" and c."position" <= v_target and c."position" > v_chapter."position" then c."position" - 1
    else c."position" end
  where c.story_id = v_chapter.story_id and c.deleted_at is null;
  perform public.fc_admin_write_audit('content.story_chapter_moved', 'story_chapter', p_id::text,
    jsonb_build_object('position', v_chapter."position"), jsonb_build_object('position', v_target));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_move_chapter(p_id uuid, p_position integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_move_chapter(p_id uuid, p_position integer) TO authenticated;

comment on function public.fc_stories_move_chapter(p_id uuid, p_position integer) is '
domain: stories
primary_entity: story_chapter
purpose: Move a chapter to a 1-based position among the chapters that are not deleted (STY-04)
reads: stories, story_chapters
writes: story_chapters, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue
';

CREATE OR REPLACE FUNCTION public.fc_stories_publish_draft_chapters(p_story_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter uuid;
  v_published integer := 0;
  v_skipped integer := 0;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if not exists (select 1 from public.stories s where s.id = p_story_id and s.deleted_at is null) then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  -- Hidden chapters stay hidden; a draft the chapter rules refuse (no block, an unpublished image) is counted and left a draft.
  for v_chapter in
    select c.id from public.story_chapters c where c.story_id = p_story_id and c.status = 'draft' and c.deleted_at is null order by c.position
  loop
    begin
      perform public.fc_stories_set_chapter_status(v_chapter, 'published');
      v_published := v_published + 1;
    exception when check_violation then
      v_skipped := v_skipped + 1;
    end;
  end loop;
  return jsonb_build_object('published', v_published, 'skipped', v_skipped);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_publish_draft_chapters(p_story_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_publish_draft_chapters(p_story_id uuid) TO authenticated;

comment on function public.fc_stories_publish_draft_chapters(p_story_id uuid) is '
domain: stories
primary_entity: story_chapter_status
purpose: Publish every draft chapter of a story in one call; drafts the chapter rules refuse are skipped and counted (STY-02, owner 2026-12-12)
reads: stories, story_chapters, story_paragraphs, media_assets, story_decks, curated_decks, curated_cards, languages, story_glossary_terms, user_story_library
writes: story_chapters, story_glossary_terms, admin_audit_logs, notifications
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content, user_notifications
';

CREATE OR REPLACE FUNCTION public.fc_stories_save_chapter(p_id uuid, p_story_id uuid, p_title text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := p_id;
  v_count integer;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_id is null then
    perform 1 from public.stories s where s.id = p_story_id and s.deleted_at is null for update;
    if not found then
      raise exception 'unknown story' using errcode = '22023';
    end if;
    select count(*) into v_count from public.story_chapters c where c.story_id = p_story_id and c.deleted_at is null;
    if v_count >= public.fc_stories_get_limit('stories.max_chapters', 500) then
      raise exception 'a story can have at most % chapters', public.fc_stories_get_limit('stories.max_chapters', 500) using errcode = '23514';
    end if;
    insert into public.story_chapters (story_id, "position", title) values (p_story_id, v_count + 1, btrim(p_title)) returning id into v_id;
    perform public.fc_admin_write_audit('content.story_chapter_created', 'story_chapter', v_id::text);
    return v_id;
  end if;
  update public.story_chapters c set title = btrim(p_title)
  where c.id = p_id and c.deleted_at is null
    and exists (select 1 from public.stories s where s.id = c.story_id and s.deleted_at is null);
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('content.story_chapter_updated', 'story_chapter', v_id::text);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_save_chapter(p_id uuid, p_story_id uuid, p_title text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_save_chapter(p_id uuid, p_story_id uuid, p_title text) TO authenticated;

comment on function public.fc_stories_save_chapter(p_id uuid, p_story_id uuid, p_title text) is '
domain: stories
primary_entity: story_chapter
purpose: Add a draft chapter at the end of a story (p_id null) or rename one (STY-06 chapter limit)
reads: stories, story_chapters, app_settings
writes: story_chapters, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue
';

CREATE OR REPLACE FUNCTION public.fc_stories_save_chapter_content(p_chapter_id uuid, p_blocks jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
  v_block jsonb;
  v_position bigint;
  v_id uuid;
  v_kind text;
  v_text text;
  v_marks jsonb;
  v_mark jsonb;
  v_asset uuid;
  v_caption text;
  v_ids uuid[] := '{}';
  v_translation text;
  v_translations jsonb;
  v_language text;
  v_value jsonb;
  v_languages text[];
  v_translated text[] := '{}';
  v_term jsonb;
  v_term_id uuid;
  v_term_ids uuid[] := '{}';
  v_start integer;
  v_length integer;
  v_ranges int4range[];
  v_range int4range;
  v_meaning text;
  v_meanings jsonb;
  v_images integer := 0;
  v_words integer := 0;
  v_deck_terms integer;
  v_max_chars integer := public.fc_stories_get_limit('stories.max_paragraph_chars', 5000);
  v_max_images integer := public.fc_stories_get_limit('stories.max_images', 30);
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_chapter_id and c.deleted_at is null and s.deleted_at is null for update of c;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  v_languages := array(select l.language_id::text from public.story_translation_languages l where l.story_id = v_chapter.story_id);
  if jsonb_typeof(p_blocks) is distinct from 'array' then
    raise exception 'blocks must be a JSON array' using errcode = '22023';
  end if;
  if v_chapter.status = 'published' and jsonb_array_length(p_blocks) = 0 then
    raise exception 'a published chapter needs at least one block' using errcode = '23514';
  end if;

  for v_block, v_position in select e.value, e.ordinality from jsonb_array_elements(p_blocks) with ordinality as e loop
    v_id := nullif(v_block ->> 'id', '')::uuid;
    v_kind := v_block ->> 'kind';
    if v_id is null or v_id = any (v_ids) then
      raise exception 'block % needs its own id', v_position using errcode = '22023';
    end if;
    v_ids := v_ids || v_id;
    if exists (select 1 from public.story_paragraphs p where p.id = v_id and p.chapter_id <> p_chapter_id) then
      raise exception 'block % belongs to another chapter', v_position using errcode = '22023';
    end if;
    if v_kind is null or v_kind not in ('text', 'heading', 'quote', 'image', 'divider') then
      raise exception 'block % has an unknown kind', v_position using errcode = '22023';
    end if;

    if v_kind in ('text', 'heading', 'quote') then
      v_text := v_block ->> 'text';
      v_marks := coalesce(v_block -> 'marks', '[]'::jsonb);
      if v_text is null or char_length(btrim(v_text)) = 0 or char_length(v_text) > v_max_chars then
        raise exception 'block % needs 1 to % characters of text', v_position, v_max_chars using errcode = '22023';
      end if;
      if jsonb_typeof(v_marks) <> 'array' then
        raise exception 'block % has marks that are not a list', v_position using errcode = '22023';
      end if;
      for v_mark in select m.value from jsonb_array_elements(v_marks) as m loop
        if (v_mark ->> 'type') is null or (v_mark ->> 'type') not in ('bold', 'italic')
          or jsonb_typeof(v_mark -> 'start') <> 'number' or jsonb_typeof(v_mark -> 'length') <> 'number'
          or (v_mark ->> 'start')::numeric < 0 or (v_mark ->> 'length')::numeric < 1
          or (v_mark ->> 'start')::numeric + (v_mark ->> 'length')::numeric > char_length(v_text) then
          raise exception 'block % has a mark outside its text', v_position using errcode = '22023';
        end if;
      end loop;
      v_words := v_words + coalesce(array_length(regexp_split_to_array(btrim(v_text), '\s+'), 1), 0);
      insert into public.story_paragraphs (id, chapter_id, "position", kind, body, asset_id, caption, deleted_at)
      values (v_id, p_chapter_id, v_position, v_kind, jsonb_build_object('text', v_text, 'marks', v_marks), null, null, null)
      on conflict (id) do update set "position" = excluded."position", kind = excluded.kind, body = excluded.body,
        asset_id = null, caption = null, deleted_at = null;
      -- STY-50, STY-73: optional plain-text translations keyed by the story's language ids; an empty or missing one clears it.
      -- The old single "translation" key is refused, so an editor tab from before the change cannot clear translations by mistake.
      if v_block ? 'translation' then
        raise exception 'block % uses the old translation key', v_position using errcode = '22023';
      end if;
      v_translations := coalesce(v_block -> 'translations', '{}'::jsonb);
      if jsonb_typeof(v_translations) <> 'object' then
        raise exception 'block % has translations that are not an object', v_position using errcode = '22023';
      end if;
      for v_language, v_value in select e.key, e.value from jsonb_each(v_translations) as e loop
        if not (v_language = any (v_languages)) or jsonb_typeof(v_value) <> 'string' then
          raise exception 'block % has a translation in a language the story does not have', v_position using errcode = '22023';
        end if;
        v_translation := nullif(btrim(v_value #>> '{}'), '');
        continue when v_translation is null;
        if char_length(v_translation) > v_max_chars then
          raise exception 'block % has a translation longer than % characters', v_position, v_max_chars using errcode = '22023';
        end if;
        insert into public.story_paragraph_translations (paragraph_id, chapter_id, language_id, body, deleted_at)
        values (v_id, p_chapter_id, v_language::smallint, v_translation, null)
        on conflict (paragraph_id, language_id) do update set chapter_id = excluded.chapter_id, body = excluded.body, deleted_at = null
        where public.story_paragraph_translations.body is distinct from excluded.body
          or public.story_paragraph_translations.deleted_at is not null;
        v_translated := v_translated || (v_id::text || ':' || v_language);
      end loop;
      -- STY-60: the block's manual marked words; ranges inside the text, not overlapping, each with a meaning. The editor shifts them as
      -- the text changes and flags those an edit touched (STY-61, needs_review).
      if jsonb_typeof(coalesce(v_block -> 'terms', '[]'::jsonb)) <> 'array' then
        raise exception 'block % has terms that are not a list', v_position using errcode = '22023';
      end if;
      v_ranges := '{}';
      for v_term in select e.value from jsonb_array_elements(coalesce(v_block -> 'terms', '[]'::jsonb)) as e loop
        v_term_id := nullif(v_term ->> 'id', '')::uuid;
        if v_term_id is null or v_term_id = any (v_term_ids)
          or exists (select 1 from public.story_glossary_terms g where g.id = v_term_id and (g.paragraph_id <> v_id or g.source <> 'manual')) then
          raise exception 'block % has a term without its own id', v_position using errcode = '22023';
        end if;
        if jsonb_typeof(v_term -> 'start') <> 'number' or jsonb_typeof(v_term -> 'length') <> 'number' then
          raise exception 'block % has a term without a range', v_position using errcode = '22023';
        end if;
        v_start := (v_term ->> 'start')::integer;
        v_length := (v_term ->> 'length')::integer;
        if v_start < 0 or v_length < 1 or v_start + v_length > char_length(v_text) then
          raise exception 'block % has a term outside its text', v_position using errcode = '22023';
        end if;
        v_range := int4range(v_start, v_start + v_length);
        if v_range && any (v_ranges) then
          raise exception 'block % has overlapping terms', v_position using errcode = '22023';
        end if;
        v_ranges := v_ranges || v_range;
        -- STY-76: one meaning per story language, 1 to 500 characters, at least one; the old single "meaning" key is refused.
        if v_term ? 'meaning' or jsonb_typeof(coalesce(v_term -> 'meanings', 'null'::jsonb)) <> 'object' then
          raise exception 'block % has a term without meanings', v_position using errcode = '22023';
        end if;
        v_meanings := '{}'::jsonb;
        for v_language, v_value in select e.key, e.value from jsonb_each(v_term -> 'meanings') as e loop
          if not (v_language = any (v_languages)) or jsonb_typeof(v_value) <> 'string' then
            raise exception 'block % has a term meaning in a language the story does not have', v_position using errcode = '22023';
          end if;
          v_meaning := btrim(v_value #>> '{}');
          continue when v_meaning = '';
          if char_length(v_meaning) > 500 then
            raise exception 'block % has a term meaning longer than 500 characters', v_position using errcode = '22023';
          end if;
          v_meanings := v_meanings || jsonb_build_object(v_language, v_meaning);
        end loop;
        if v_meanings = '{}'::jsonb then
          raise exception 'block % has a term without a meaning', v_position using errcode = '22023';
        end if;
        v_term_ids := v_term_ids || v_term_id;
        insert into public.story_glossary_terms (id, paragraph_id, chapter_id, start_offset, char_count, source, meanings, transcription,
          part_of_speech_id, lemma, note, needs_review, deleted_at)
        values (v_term_id, v_id, p_chapter_id, v_start, v_length, 'manual', v_meanings, nullif(btrim(coalesce(v_term ->> 'transcription', '')), ''),
          nullif(v_term ->> 'part_of_speech_id', '')::smallint, nullif(btrim(coalesce(v_term ->> 'lemma', '')), ''),
          nullif(btrim(coalesce(v_term ->> 'note', '')), ''), coalesce((v_term ->> 'needs_review')::boolean, false), null)
        on conflict (id) do update set start_offset = excluded.start_offset, char_count = excluded.char_count, meanings = excluded.meanings,
          transcription = excluded.transcription, part_of_speech_id = excluded.part_of_speech_id, lemma = excluded.lemma, note = excluded.note,
          needs_review = excluded.needs_review, deleted_at = null;
      end loop;
      continue;
    end if;

    if v_kind = 'image' then
      v_asset := nullif(v_block ->> 'asset_id', '')::uuid;
      v_caption := nullif(btrim(coalesce(v_block ->> 'caption', '')), '');
      if v_asset is null then
        raise exception 'block % needs an image', v_position using errcode = '22023';
      end if;
      perform public.fc_stories_assert_story_image(v_asset, v_chapter.status = 'published');
      v_images := v_images + 1;
      if v_images > v_max_images then
        raise exception 'a chapter can have at most % images', v_max_images using errcode = '23514';
      end if;
      if char_length(coalesce(v_caption, '')) > 300 then
        raise exception 'block % has a caption longer than 300 characters', v_position using errcode = '22023';
      end if;
      insert into public.story_paragraphs (id, chapter_id, "position", kind, body, asset_id, caption, deleted_at)
      values (v_id, p_chapter_id, v_position, 'image', null, v_asset, v_caption, null)
      on conflict (id) do update set "position" = excluded."position", kind = excluded.kind, body = null,
        asset_id = excluded.asset_id, caption = excluded.caption, deleted_at = null;
      continue;
    end if;

    insert into public.story_paragraphs (id, chapter_id, "position", kind, body, asset_id, caption, deleted_at)
    values (v_id, p_chapter_id, v_position, 'divider', null, null, null, null)
    on conflict (id) do update set "position" = excluded."position", kind = excluded.kind, body = null,
      asset_id = null, caption = null, deleted_at = null;
  end loop;

  -- ST10: blocks left out are soft-deleted, so the comments and reading positions anchored to them survive.
  update public.story_paragraphs p set deleted_at = now()
  where p.chapter_id = p_chapter_id and p.deleted_at is null and not (p.id = any (v_ids));
  update public.story_paragraph_translations t set deleted_at = now()
  where t.chapter_id = p_chapter_id and t.deleted_at is null and not ((t.paragraph_id::text || ':' || t.language_id::text) = any (v_translated));
  update public.story_glossary_terms g set deleted_at = now()
  where g.chapter_id = p_chapter_id and g.source = 'manual' and g.deleted_at is null and not (g.id = any (v_term_ids));
  update public.story_chapters set word_count = v_words, updated_at = now() where id = p_chapter_id;
  -- STY-56: the new text is matched against the linked decks at once, so the editor previews the result before publishing (AC-ST09).
  v_deck_terms := private.fc_stories_match_chapter_terms(p_chapter_id);
  perform public.fc_admin_write_audit('content.story_chapter_content_saved', 'story_chapter', p_chapter_id::text,
    null, jsonb_build_object('blocks', cardinality(v_ids), 'words', v_words, 'translated', cardinality(v_translated), 'terms', cardinality(v_term_ids),
      'deck_terms', v_deck_terms));
  return jsonb_build_object('blocks', cardinality(v_ids), 'words', v_words, 'translated', cardinality(v_translated), 'terms', cardinality(v_term_ids),
    'deck_terms', v_deck_terms);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_save_chapter_content(p_chapter_id uuid, p_blocks jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_save_chapter_content(p_chapter_id uuid, p_blocks jsonb) TO authenticated;

comment on function public.fc_stories_save_chapter_content(p_chapter_id uuid, p_blocks jsonb) is '
domain: stories
primary_entity: story_paragraph
purpose: Replace the blocks of a chapter with their translations and manual marked words, keeping ids stable and soft-deleting the blocks left out, then match the linked decks again (ST9, ST10, STY-06, STY-50, STY-56, STY-60, STY-61, STY-73, STY-76)
reads: story_translation_languages, stories, story_chapters, story_paragraphs, story_paragraph_translations, story_glossary_terms, story_decks, curated_decks, curated_cards, languages, media_assets, app_settings
writes: story_paragraphs, story_paragraph_translations, story_glossary_terms, story_chapters, admin_audit_logs
access: authenticated (content editor)
sync_impact: story_content
';

CREATE OR REPLACE FUNCTION public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_ids smallint[], p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := p_id;
  v_new boolean := p_id is null;
  v_status text := 'draft';
  v_languages smallint[] := coalesce(p_translation_language_ids, '{}');
  v_before smallint[] := '{}';
  v_removed smallint[];
  v_language smallint;
  v_chapter uuid;
  v_max_languages integer := public.fc_stories_get_limit('stories.max_translation_languages', 3);
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if not v_new then
    select s.status into v_status from public.stories s where s.id = p_id and s.deleted_at is null for update;
    if not found then
      raise exception 'unknown story' using errcode = '22023';
    end if;
  end if;
  if p_cover_asset_id is not null then
    -- Learners already see a published story, so its new cover must be published too.
    perform public.fc_stories_assert_story_image(p_cover_asset_id, v_status = 'published');
  end if;
  if p_level_tag_id is not null and not exists (
    select 1 from public.content_tags t where t.id = p_level_tag_id and t.kind = 'level' and t.archived_at is null
  ) then
    raise exception 'unknown or archived level tag' using errcode = '23503';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as x(tag_id)
    where not exists (select 1 from public.content_tags t where t.id = x.tag_id and t.archived_at is null)
  ) then
    raise exception 'unknown or archived tag' using errcode = '23503';
  end if;
  -- STY-70: an ordered list of distinct languages, none the text language, at most the limit; a learnable story needs one.
  if array_position(v_languages, null) is not null or cardinality(v_languages) <> (select count(distinct l) from unnest(v_languages) as l) then
    raise exception 'each translation language is listed once' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_languages) as x(id) where not exists (select 1 from public.languages l where l.id = x.id)) then
    raise exception 'unknown translation language' using errcode = '23503';
  end if;
  if p_text_language_id = any (v_languages) then
    raise exception 'a translation language differs from the text language' using errcode = '23514';
  end if;
  if cardinality(v_languages) > v_max_languages then
    raise exception 'a story has at most % translation languages', v_max_languages using errcode = '23514';
  end if;
  if coalesce(p_is_learnable, false) and cardinality(v_languages) = 0 then
    raise exception 'a learnable story needs a translation language' using errcode = '23514';
  end if;
  if not v_new then
    select coalesce(array_agg(l.language_id order by l."position"), '{}') into v_before from public.story_translation_languages l where l.story_id = p_id;
  end if;
  if v_new then
    insert into public.stories (title, description, cover_asset_id, text_language_id, level_tag_id, is_learnable, is_completed, created_by)
    values (btrim(p_title), btrim(coalesce(p_description, '')), p_cover_asset_id, p_text_language_id, p_level_tag_id,
            coalesce(p_is_learnable, false), coalesce(p_is_completed, false), (select auth.uid()))
    returning id into v_id;
  end if;
  if not v_new then
    update public.stories
    set title = btrim(p_title), description = btrim(coalesce(p_description, '')), cover_asset_id = p_cover_asset_id,
        text_language_id = p_text_language_id, level_tag_id = p_level_tag_id,
        is_learnable = coalesce(p_is_learnable, false), is_completed = coalesce(p_is_completed, false)
    where id = p_id;
  end if;
  delete from public.story_tags where story_id = v_id;
  insert into public.story_tags (story_id, tag_id) select v_id, t from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as t on conflict do nothing;
  -- STY-72: a removed language takes its translations and its decks with it.
  v_removed := array(select unnest(v_before) except select unnest(v_languages));
  foreach v_language in array v_removed loop
    perform private.fc_stories_delete_translation_language(v_id, v_language);
  end loop;
  if v_before is distinct from v_languages then
    -- Move the kept rows out of the way first, so a reorder does not hit story_translation_languages_story_id_position_key.
    update public.story_translation_languages set "position" = "position" + 1000 where story_id = v_id;
    delete from public.story_translation_languages where story_id = v_id and not (language_id = any (v_languages));
    insert into public.story_translation_languages (story_id, language_id, "position")
    select v_id, x.id, x.ordinality from unnest(v_languages) with ordinality as x(id, ordinality)
    on conflict (story_id, language_id) do update set "position" = excluded."position";
  end if;
  if cardinality(v_removed) > 0 then
    for v_chapter in select c.id from public.story_chapters c where c.story_id = v_id and c.deleted_at is null loop
      perform private.fc_stories_match_chapter_terms(v_chapter);
    end loop;
  end if;
  perform public.fc_admin_write_audit(case when v_new then 'content.story_created' else 'content.story_updated' end, 'story', v_id::text,
    case when v_new then null else jsonb_build_object('translation_language_ids', to_jsonb(v_before)) end,
    jsonb_build_object('translation_language_ids', to_jsonb(v_languages)));
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_ids smallint[], p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_ids smallint[], p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) TO authenticated;

comment on function public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint, p_translation_language_ids smallint[], p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) is '
domain: stories
primary_entity: story
purpose: Create (p_id null) or update a story, its tags and its ordered translation languages (ST1, STY-05, STY-70..STY-72)
reads: stories, content_tags, media_assets, languages, story_translation_languages, story_chapters
writes: stories, story_tags, story_translation_languages, story_paragraph_translations, story_decks, story_glossary_terms, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue
';

CREATE OR REPLACE FUNCTION public.fc_stories_set_chapter_status(p_id uuid, p_status text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_chapter public.story_chapters;
  v_asset uuid;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_status is null or p_status not in ('draft', 'published', 'hidden') then
    raise exception 'unknown status %', p_status using errcode = '22023';
  end if;
  select c.* into v_chapter from public.story_chapters c join public.stories s on s.id = c.story_id
  where c.id = p_id and c.deleted_at is null and s.deleted_at is null for update of c;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;
  if v_chapter.status = p_status then
    return false;
  end if;
  if p_status = 'draft' and v_chapter.first_published_at is not null then
    raise exception 'a chapter learners have seen can be hidden, not turned back into a draft' using errcode = '23514';
  end if;
  if p_status = 'published' then
    if not exists (select 1 from public.story_paragraphs p where p.chapter_id = p_id and p.deleted_at is null) then
      raise exception 'a chapter needs at least one block to be published' using errcode = '23514';
    end if;
    for v_asset in select p.asset_id from public.story_paragraphs p where p.chapter_id = p_id and p.deleted_at is null and p.asset_id is not null loop
      perform public.fc_stories_assert_story_image(v_asset, true);
    end loop;
    -- STY-56: matched again on publish, so cards added to a linked deck since the last save are marked too.
    perform private.fc_stories_match_chapter_terms(p_id);
  end if;
  update public.story_chapters
  set status = p_status, first_published_at = case when p_status = 'published' then coalesce(first_published_at, now()) else first_published_at end
  where id = p_id;
  perform public.fc_admin_write_audit('content.story_chapter_status_changed', 'story_chapter', p_id::text,
    jsonb_build_object('status', v_chapter.status), jsonb_build_object('status', p_status));
  -- True only on the first publish: readers hear about a new chapter only once (STY-02, STY-45).
  if p_status = 'published' and v_chapter.first_published_at is null then
    perform private.fc_stories_notify_new_chapter(p_id);
    return true;
  end if;
  return false;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_set_chapter_status(p_id uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_set_chapter_status(p_id uuid, p_status text) TO authenticated;

comment on function public.fc_stories_set_chapter_status(p_id uuid, p_status text) is '
domain: stories
primary_entity: story_chapter_status
purpose: Publish, hide or (before the first publish) return a chapter to draft; true when this was its first publish, which notifies the readers of the story (ST5, STY-02, STY-45)
reads: stories, story_chapters, story_paragraphs, media_assets, story_decks, curated_decks, curated_cards, languages, story_glossary_terms, user_story_library
writes: story_chapters, story_glossary_terms, admin_audit_logs, notifications
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content, user_notifications
';

CREATE OR REPLACE FUNCTION public.fc_stories_set_story_decks(p_story_id uuid, p_deck_ids uuid[]) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
  v_ids uuid[] := coalesce(p_deck_ids, '{}');
  v_before jsonb;
  v_chapter uuid;
  v_terms integer := 0;
  v_max_decks integer := public.fc_stories_get_limit('stories.max_decks', 10);
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  select * into v_story from public.stories s where s.id = p_story_id and s.deleted_at is null for update;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  if cardinality(v_ids) > 0 and not v_story.is_learnable then
    raise exception 'only a learnable story links decks' using errcode = '23514';
  end if;
  if cardinality(v_ids) > v_max_decks then
    raise exception 'a story can link at most % decks', v_max_decks using errcode = '23514';
  end if;
  if array_position(v_ids, null) is not null or cardinality(v_ids) <> (select count(distinct d) from unnest(v_ids) as d) then
    raise exception 'each deck is linked once' using errcode = '22023';
  end if;
  -- STY-55, STY-77: published decks whose cards go from the story's text language to one of its translation languages.
  if exists (select 1 from unnest(v_ids) as d(id) where not exists (
    select 1 from public.curated_decks cd where cd.id = d.id and cd.status = 'published'
      and cd.first_language_id = v_story.text_language_id
      and cd.second_language_id in (select l.language_id from public.story_translation_languages l where l.story_id = p_story_id))) then
    raise exception 'a linked deck must be published and go from the story''s language to one of its translation languages' using errcode = '23514';
  end if;

  select coalesce(jsonb_agg(sd.curated_deck_id order by sd."position"), '[]'::jsonb) into v_before from public.story_decks sd where sd.story_id = p_story_id;
  delete from public.story_decks sd where sd.story_id = p_story_id and not (sd.curated_deck_id = any (v_ids));
  insert into public.story_decks (story_id, curated_deck_id, "position")
  select p_story_id, d.id, d.ordinality from unnest(v_ids) with ordinality as d(id, ordinality)
  on conflict (story_id, curated_deck_id) do update set "position" = excluded."position"
  where public.story_decks."position" <> excluded."position";
  -- STY-56: the server marks the matches again whenever the linked decks change.
  for v_chapter in select c.id from public.story_chapters c where c.story_id = p_story_id and c.deleted_at is null loop
    v_terms := v_terms + private.fc_stories_match_chapter_terms(v_chapter);
  end loop;
  perform public.fc_admin_write_audit('content.story_decks_changed', 'story', p_story_id::text,
    jsonb_build_object('deck_ids', v_before), jsonb_build_object('deck_ids', to_jsonb(v_ids), 'terms', v_terms));
  return jsonb_build_object('decks', cardinality(v_ids), 'terms', v_terms);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_set_story_decks(p_story_id uuid, p_deck_ids uuid[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_set_story_decks(p_story_id uuid, p_deck_ids uuid[]) TO authenticated;

comment on function public.fc_stories_set_story_decks(p_story_id uuid, p_deck_ids uuid[]) is '
domain: stories
primary_entity: story_deck
purpose: Replace the curated decks linked to a learnable story, in order, and mark their matches in every chapter again; returns the deck and term counts (STY-55, STY-56)
reads: stories, story_translation_languages, curated_decks, curated_cards, story_decks, story_chapters, story_paragraphs, story_glossary_terms, languages, app_settings
writes: story_decks, story_glossary_terms, admin_audit_logs
access: authenticated (content editor)
sync_impact: story_content
';

CREATE OR REPLACE FUNCTION public.fc_stories_set_story_illustration(p_story_id uuid, p_illustration_key smallint) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  -- null puts the story back on the picture its id points to; a key outside 1..30 is refused by stories_illustration_key_range_check.
  -- An uploaded cover still wins over the picture on every screen (ADR 0008 point 3).
  update public.stories set illustration_key = p_illustration_key where id = p_story_id and deleted_at is null;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('content.story_updated', 'story', p_story_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_set_story_illustration(p_story_id uuid, p_illustration_key smallint) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_set_story_illustration(p_story_id uuid, p_illustration_key smallint) TO authenticated;

comment on function public.fc_stories_set_story_illustration(p_story_id uuid, p_illustration_key smallint) is '
domain: stories
primary_entity: story_illustration
purpose: Set the picture of a story from the default set of 30, shown when it has no uploaded cover (null = the one its id points to; ADR 0009)
reads: stories
writes: stories, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue
';

CREATE OR REPLACE FUNCTION public.fc_stories_set_story_status(p_id uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_story public.stories;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_status is null or p_status not in ('draft', 'published', 'hidden') then
    raise exception 'unknown status %', p_status using errcode = '22023';
  end if;
  select * into v_story from public.stories s where s.id = p_id and s.deleted_at is null for update;
  if not found then
    raise exception 'unknown story' using errcode = '22023';
  end if;
  if v_story.status = p_status then
    return;
  end if;
  if p_status = 'draft' and v_story.first_published_at is not null then
    raise exception 'a story learners have seen can be hidden, not turned back into a draft' using errcode = '23514';
  end if;
  if p_status = 'published' then
    -- STY-01: no published chapter is needed (learners see an empty chapter list); a cover is optional (ADR 0009), and published if set.
    if v_story.cover_asset_id is not null then
      perform public.fc_stories_assert_story_image(v_story.cover_asset_id, true);
    end if;
  end if;
  update public.stories
  set status = p_status, first_published_at = case when p_status = 'published' then coalesce(first_published_at, now()) else first_published_at end
  where id = p_id;
  perform public.fc_admin_write_audit('content.story_status_changed', 'story', p_id::text,
    jsonb_build_object('status', v_story.status), jsonb_build_object('status', p_status));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_set_story_status(p_id uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_set_story_status(p_id uuid, p_status text) TO authenticated;

comment on function public.fc_stories_set_story_status(p_id uuid, p_status text) is '
domain: stories
primary_entity: story_status
purpose: Publish, hide or (before the first publish) return a story to draft (STY-01, STY-03)
reads: stories, media_assets
writes: stories, admin_audit_logs
access: authenticated (content editor)
sync_impact: global_story_catalogue, story_content
';

CREATE OR REPLACE FUNCTION public.fc_stories_set_term_disabled(p_id uuid, p_is_disabled boolean) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_term public.story_glossary_terms;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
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
