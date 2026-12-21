CREATE OR REPLACE FUNCTION public.fc_srs_get_reminder_decks(p_user_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  -- Same rows as apps/web/src/features/srs/data/sql/select-reminder-due-cards.sql: learning cards (boxes 1..7, not excluded)
  -- of every root deck, walked to depth 64. The due instant is last_answered_at cut to milliseconds plus review_interval_ms,
  -- as dueAt (features/srs/domain/card-state.ts) computes it from the synced text, so device and server derive the same key.
  with recursive tree(id, root_id, depth) as (
    select d.id, d.id, 0 from public.decks d where d.owner_id = p_user_id and d.parent_id is null
    union all
    select child.id, t.root_id, t.depth + 1
      from public.decks child join tree t on child.parent_id = t.id
     where t.depth < 64
  ),
  tree_decks(id, root_id) as materialized (
    select id, min(root_id::text)::uuid from tree group by id
  ),
  dues as (
    select t.root_id,
           floor(extract(epoch from p.last_answered_at) * 1000)::bigint + b.review_interval_ms as due_ms
      from tree_decks t
      join public.cards c on c.deck_id = t.id
      join public.card_progress p on p.id = c.id
      join public.srs_boxes b on b.id = p.box_id
     where b.position between 1 and 7 and not p.is_excluded
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', root.id, 'first_name', root.first_name, 'second_name', root.second_name, 'due', d.due)
                            order by root.created_at, root.id), '[]'::jsonb)
    from (select root_id, jsonb_agg(due_ms order by due_ms) as due from dues group by root_id) d
    join public.decks root on root.id = d.root_id
$$;

REVOKE ALL ON FUNCTION public.fc_srs_get_reminder_decks(p_user_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_srs_get_reminder_decks(p_user_id uuid) is '
domain: srs
primary_entity: reminder_decks
purpose: Get the due instants (epoch ms) of a learner''s learning cards per root deck, the reminder engine''s input
reads: decks, cards, card_progress, srs_boxes
writes: none
access: internal
sync_impact: none
';
