CREATE OR REPLACE FUNCTION public.fc_content_assert_curated_deck_draft(p_deck uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_root uuid := public.fc_content_get_curated_deck_root(p_deck);
  v_status text;
begin
  if v_root is null then
    raise exception 'unknown deck' using errcode = '22023';
  end if;
  select status into v_status from public.curated_decks where id = v_root;
  if v_status <> 'draft' then
    raise exception 'only a draft deck can be edited' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_assert_curated_deck_draft(p_deck uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_content_assert_curated_deck_draft(p_deck uuid) is '
domain: content
primary_entity: curated_deck_draft
purpose: Assert curated deck draft
reads: curated_decks
writes: none
access: internal
sync_impact: none
';
