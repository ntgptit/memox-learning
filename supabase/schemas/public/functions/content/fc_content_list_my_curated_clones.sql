CREATE OR REPLACE FUNCTION public.fc_content_list_my_curated_clones() RETURNS TABLE(deck_id uuid, curated_deck_id uuid, curated_version integer, cloned_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return query
  select o.deck_id, o.curated_deck_id, o.curated_version, o.cloned_at
  from public.deck_curated_origins o where o.owner_id = (select auth.uid()) order by o.cloned_at desc;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_my_curated_clones() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_my_curated_clones() TO authenticated;

comment on function public.fc_content_list_my_curated_clones() is '
domain: content
primary_entity: my_curated_clones
purpose: List my curated clones
reads: deck_curated_origins
writes: none
access: authenticated
sync_impact: none
';
