CREATE OR REPLACE FUNCTION public.fc_ebooks_save_chapter_draft(
  p_chapter_id uuid,
  p_schema_version integer,
  p_min_template_version text,
  p_document_json jsonb,
  p_draft_translations_json jsonb,
  p_media_asset_ids uuid[],
  p_candidate_hash text
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_schema_version integer := coalesce(p_schema_version, 1);
  v_min_template_version text := coalesce(nullif(btrim(coalesce(p_min_template_version, '')), ''), '1.0.0');
  v_translations jsonb := coalesce(p_draft_translations_json, '{}'::jsonb);
  v_media_ids uuid[] := coalesce(p_media_asset_ids, '{}'::uuid[]);
  v_candidate_hash text := btrim(coalesce(p_candidate_hash, ''));
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_chapter_id is null then
    raise exception 'chapter_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebook_chapters c where c.id = p_chapter_id and c.deleted_at is null) then
    raise exception 'unknown chapter' using errcode = '23503';
  end if;
  if v_schema_version < 1 then
    raise exception 'schema_version must be at least 1' using errcode = '22023';
  end if;
  if p_document_json is null or jsonb_typeof(p_document_json) <> 'object' then
    raise exception 'document_json must be a JSON object' using errcode = '22023';
  end if;
  if jsonb_typeof(v_translations) <> 'object' then
    raise exception 'draft_translations_json must be a JSON object' using errcode = '22023';
  end if;
  if array_position(v_media_ids, null) is not null then
    raise exception 'media_asset_ids must not contain null entries' using errcode = '22023';
  end if;
  if v_candidate_hash = '' then
    raise exception 'candidate_hash is required' using errcode = '22023';
  end if;

  insert into public.ebook_chapter_drafts (
    chapter_id, schema_version, min_template_version, document_json,
    draft_translations_json, media_asset_ids, candidate_hash, updated_by, updated_at
  ) values (
    p_chapter_id, v_schema_version, v_min_template_version, p_document_json,
    v_translations, v_media_ids, v_candidate_hash, (select auth.uid()), now()
  )
  on conflict (chapter_id) do update
    set schema_version = excluded.schema_version,
        min_template_version = excluded.min_template_version,
        document_json = excluded.document_json,
        draft_translations_json = excluded.draft_translations_json,
        media_asset_ids = excluded.media_asset_ids,
        candidate_hash = excluded.candidate_hash,
        updated_by = excluded.updated_by,
        updated_at = now();
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_save_chapter_draft(p_chapter_id uuid, p_schema_version integer, p_min_template_version text, p_document_json jsonb, p_draft_translations_json jsonb, p_media_asset_ids uuid[], p_candidate_hash text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_save_chapter_draft(p_chapter_id uuid, p_schema_version integer, p_min_template_version text, p_document_json jsonb, p_draft_translations_json jsonb, p_media_asset_ids uuid[], p_candidate_hash text) TO authenticated;

comment on function public.fc_ebooks_save_chapter_draft(p_chapter_id uuid, p_schema_version integer, p_min_template_version text, p_document_json jsonb, p_draft_translations_json jsonb, p_media_asset_ids uuid[], p_candidate_hash text) is '
domain: ebooks
primary_entity: ebook_chapter_draft
purpose: Save server-only draft document, translations, media references, and candidate hash for a chapter
reads: ebook_chapters
writes: ebook_chapter_drafts
access: authenticated (content editor)
sync_impact: none
';
