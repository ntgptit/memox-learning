CREATE OR REPLACE FUNCTION public.fc_content_delete_curated_deck(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_deck public.curated_decks;
  v_decks integer;
begin
  if not (select public.fc_accounts_check_permission('curated.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select * into v_deck from public.curated_decks where id = p_id for update;
  if not found then
    raise exception 'unknown deck' using errcode = '22023';
  end if;
  perform public.fc_content_assert_curated_deck_draft(p_id);
  select count(*) into v_decks from public.fc_content_get_curated_deck_tree(p_id);
  delete from public.curated_decks where id = p_id;
  perform public.fc_admin_write_audit('content.deck_deleted', 'curated_deck', p_id::text, jsonb_build_object('name', coalesce(nullif(v_deck.first_name, ''), v_deck.second_name)), jsonb_build_object('decks', v_decks));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_delete_curated_deck(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_delete_curated_deck(p_id uuid) TO authenticated;

comment on function public.fc_content_delete_curated_deck(p_id uuid) is '
domain: content
primary_entity: curated_deck
purpose: Delete curated deck
reads: curated_decks
writes: curated_decks
access: authenticated
sync_impact: curated_decks
';
