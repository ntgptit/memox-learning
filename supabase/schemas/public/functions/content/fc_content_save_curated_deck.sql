CREATE OR REPLACE FUNCTION public.fc_content_save_curated_deck(p_id uuid, p_first_language_id smallint, p_second_language_id smallint, p_first_name text, p_second_name text, p_description text, p_source_id uuid, p_tag_ids uuid[], p_parent_id uuid DEFAULT NULL::uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := p_id;
  v_new boolean := p_id is null;
  v_root public.curated_decks;
begin
  perform public.fc_content_assert_curated_author();
  if not exists (select 1 from public.content_sources where id = p_source_id and archived_at is null) then
    raise exception 'unknown or archived source' using errcode = '23503';
  end if;
  if v_new then
    if p_parent_id is not null then
      perform public.fc_content_assert_curated_deck_draft(p_parent_id);
      select * into v_root from public.curated_decks where id = public.fc_content_get_curated_deck_root(p_parent_id);
    end if;
    -- A sub-deck mirrors its root's status (always draft here) and version.
    insert into public.curated_decks (first_language_id, second_language_id, first_name, second_name, description, source_id, created_by, parent_id, version)
    values (p_first_language_id, p_second_language_id, btrim(p_first_name), btrim(p_second_name), btrim(coalesce(p_description, '')), p_source_id, (select auth.uid()), p_parent_id, coalesce(v_root.version, 0))
    returning id into v_id;
  end if;
  if not v_new then
    perform public.fc_content_assert_curated_deck_draft(p_id);
    update public.curated_decks
    set first_language_id = p_first_language_id, second_language_id = p_second_language_id, first_name = btrim(p_first_name),
        second_name = btrim(p_second_name), description = btrim(coalesce(p_description, '')), source_id = p_source_id, updated_at = now()
    where id = p_id;
  end if;
  delete from public.curated_deck_tags where deck_id = v_id;
  insert into public.curated_deck_tags (deck_id, tag_id) select v_id, t from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as t on conflict do nothing;
  perform public.fc_admin_write_audit(case when v_new then 'content.deck_created' else 'content.deck_updated' end, 'curated_deck', v_id::text);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_save_curated_deck(p_id uuid, p_first_language_id smallint, p_second_language_id smallint, p_first_name text, p_second_name text, p_description text, p_source_id uuid, p_tag_ids uuid[], p_parent_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_save_curated_deck(p_id uuid, p_first_language_id smallint, p_second_language_id smallint, p_first_name text, p_second_name text, p_description text, p_source_id uuid, p_tag_ids uuid[], p_parent_id uuid) TO authenticated;

comment on function public.fc_content_save_curated_deck(p_id uuid, p_first_language_id smallint, p_second_language_id smallint, p_first_name text, p_second_name text, p_description text, p_source_id uuid, p_tag_ids uuid[], p_parent_id uuid) is '
domain: content
primary_entity: curated_deck
purpose: Save curated deck
reads: content_sources, curated_decks, curated_deck_tags
writes: curated_decks, curated_deck_tags
access: authenticated
sync_impact: curated_decks, curated_deck_tags
';
