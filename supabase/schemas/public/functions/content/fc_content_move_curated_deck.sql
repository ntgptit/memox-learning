CREATE OR REPLACE FUNCTION public.fc_content_move_curated_deck(p_id uuid, p_parent_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_root public.curated_decks;
begin
  perform public.fc_content_assert_curated_author();
  perform public.fc_content_assert_curated_deck_draft(p_id);
  if p_parent_id is not null then
    perform public.fc_content_assert_curated_deck_draft(p_parent_id);
  end if;
  update public.curated_decks set parent_id = p_parent_id, updated_at = now() where id = p_id;
  select * into v_root from public.curated_decks where id = public.fc_content_get_curated_deck_root(p_id);
  update public.curated_decks d
  set status = v_root.status, version = v_root.version, updated_at = now()
  from public.fc_content_get_curated_deck_tree(p_id) n
  where d.id = n.id and d.id <> v_root.id;
  perform public.fc_admin_write_audit('content.deck_moved', 'curated_deck', p_id::text, null, jsonb_build_object('parent_id', p_parent_id));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_move_curated_deck(p_id uuid, p_parent_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_move_curated_deck(p_id uuid, p_parent_id uuid) TO authenticated;

comment on function public.fc_content_move_curated_deck(p_id uuid, p_parent_id uuid) is '
domain: content
primary_entity: curated_deck
purpose: Move curated deck
reads: curated_decks
writes: curated_decks
access: authenticated
sync_impact: curated_decks
';
