CREATE OR REPLACE FUNCTION public.fc_content_set_curated_deck_status(p_id uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_deck public.curated_decks;
  v_after public.curated_decks;
begin
  perform public.fc_content_assert_curated_author();
  select * into v_deck from public.curated_decks where id = p_id for update;
  if not found then
    raise exception 'unknown deck' using errcode = '22023';
  end if;
  if v_deck.parent_id is not null then
    raise exception 'only the root deck of a tree has a status' using errcode = '23514';
  end if;
  if v_deck.status = p_status then
    return;
  end if;
  if not ((v_deck.status, p_status) in (('draft', 'review'), ('review', 'draft'), ('review', 'published'), ('published', 'archived'), ('published', 'draft'), ('archived', 'draft'))) then
    raise exception 'a % deck cannot become %', v_deck.status, p_status using errcode = '23514';
  end if;
  if p_status = 'published' then
    if not exists (select 1 from public.curated_cards c join public.fc_content_get_curated_deck_tree(p_id) n on n.id = c.deck_id) then
      raise exception 'a deck needs at least one card to be published' using errcode = '23514';
    end if;
    update public.curated_decks
    set status = 'published', version = version + 1, reviewed_by = (select auth.uid()), published_at = now(), updated_at = now()
    where id = p_id;
  end if;
  if p_status <> 'published' then
    update public.curated_decks set status = p_status, updated_at = now() where id = p_id;
  end if;
  select * into v_after from public.curated_decks where id = p_id;
  update public.curated_decks d
  set status = v_after.status, version = v_after.version, updated_at = now()
  from public.fc_content_get_curated_deck_tree(p_id) n
  where d.id = n.id and d.id <> p_id;
  perform public.fc_admin_write_audit('content.deck_status_changed', 'curated_deck', p_id::text, jsonb_build_object('status', v_deck.status), jsonb_build_object('status', p_status));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_set_curated_deck_status(p_id uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_set_curated_deck_status(p_id uuid, p_status text) TO authenticated;

comment on function public.fc_content_set_curated_deck_status(p_id uuid, p_status text) is '
domain: content
primary_entity: curated_deck_status
purpose: Set curated deck status
reads: curated_decks, curated_cards
writes: curated_decks
access: authenticated
sync_impact: curated_decks
';
