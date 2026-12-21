-- The top curated decks as a server-paged table source (TASK-ADMIN-DATA-TABLE): roots only, with the cards and sub-decks of each tree.
-- Definition: supabase/schemas/public/functions/content/fc_content_list_curated_decks_page.sql
-- Rollback plan: drop function public.fc_content_list_curated_decks_page(text, text, text, integer, integer).
CREATE OR REPLACE FUNCTION public.fc_content_list_curated_decks_page(p_search text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_sort text DEFAULT 'updated_desc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, first_language_id smallint, second_language_id smallint, first_name text, second_name text, status text, version integer, source_id uuid, card_total bigint, sub_deck_total bigint, updated_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'updated_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_content_assert_curated_author();
  if v_sort not in ('updated_asc', 'updated_desc', 'name_asc', 'name_desc', 'cards_asc', 'cards_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_status is not null and p_status not in ('draft', 'review', 'published', 'archived') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  return query
  with recursive tree(root_id, deck_id) as (
    select d.id, d.id from public.curated_decks d where d.parent_id is null
    union all
    select t.root_id, c.id from tree t join public.curated_decks c on c.parent_id = t.deck_id
  ),
  sums as (
    select t.root_id, count(*) - 1 as subs, coalesce(sum((select count(*) from public.curated_cards c where c.deck_id = t.deck_id)), 0)::bigint as cards
    from tree t group by t.root_id
  )
  select d.id, d.first_language_id, d.second_language_id, d.first_name, d.second_name, d.status, d.version, d.source_id, s.cards, s.subs, d.updated_at, count(*) over ()
  from public.curated_decks d
  join sums s on s.root_id = d.id
  where (coalesce(p_search, '') = '' or d.first_name ilike v_like or d.second_name ilike v_like)
    and (p_status is null or d.status = p_status)
  order by
    case when v_sort = 'updated_asc' then d.updated_at end asc,
    case when v_sort = 'name_asc' then lower(coalesce(nullif(btrim(d.first_name), ''), d.second_name)) end asc,
    case when v_sort = 'name_desc' then lower(coalesce(nullif(btrim(d.first_name), ''), d.second_name)) end desc,
    case when v_sort = 'cards_asc' then s.cards end asc,
    case when v_sort = 'cards_desc' then s.cards end desc,
    d.updated_at desc, d.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_curated_decks_page(p_search text, p_status text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_curated_decks_page(p_search text, p_status text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_content_list_curated_decks_page(p_search text, p_status text, p_sort text, p_limit integer, p_offset integer) is '
domain: content
primary_entity: curated_decks
purpose: List the top curated decks (the roots of the trees) a page at a time, each with the cards and sub-decks of its whole tree (search by name, status filter, whitelisted sort) and the total of the filtered set
reads: curated_decks, curated_cards
writes: none
access: authenticated
sync_impact: none
';
