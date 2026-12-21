CREATE OR REPLACE FUNCTION public.fc_content_clone_curated_deck(p_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_deck public.curated_decks;
  v_new uuid := gen_random_uuid();
  v_box uuid;
  v_now timestamptz := now();
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_deck from public.curated_decks where id = p_id and status = 'published' and parent_id is null for share;
  if not found then
    raise exception 'this deck is not published' using errcode = '22023';
  end if;
  select b.id into v_box from public.srs_boxes b where b.owner_id = v_user and b.position = 0 order by b.created_at limit 1;

  -- One new id per curated deck of the tree, the root's being v_new.
  create temporary table pg_temp.clone_decks on commit drop as
    select n.id as curated_id, n.parent_id as curated_parent, n.depth, case when n.id = p_id then v_new else gen_random_uuid() end as new_id
    from public.fc_content_get_curated_deck_tree(p_id) n;

  insert into public.decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, second_name, author, note, link, created_at, updated_at)
  select m.new_id, v_user, pm.new_id, d.first_language_id, d.second_language_id, d.first_name, d.second_name,
         s.name, nullif(d.description, ''), s.url, v_now + (m.depth * interval '1 millisecond'), v_now + (m.depth * interval '1 millisecond')
  from pg_temp.clone_decks m
  join public.curated_decks d on d.id = m.curated_id
  join public.content_sources s on s.id = d.source_id
  left join pg_temp.clone_decks pm on pm.curated_id = m.curated_parent;

  -- One id per card, kept for its sides and its progress row; created_at steps by a millisecond so the order survives.
  create temporary table pg_temp.clone_cards on commit drop as
    select gen_random_uuid() as card_id, m.new_id as new_deck_id, c.*, v_now + (c.position * interval '1 millisecond') as stamp
    from public.curated_cards c join pg_temp.clone_decks m on m.curated_id = c.deck_id;

  insert into public.cards (id, owner_id, deck_id, part_of_speech_id, created_at, updated_at)
  select card_id, v_user, new_deck_id, part_of_speech_id, stamp, stamp from pg_temp.clone_cards;

  insert into public.card_sides (id, owner_id, card_id, side, text, transcription, example, note, created_at, updated_at)
  select gen_random_uuid(), v_user, card_id, 'first', first_text, first_transcription, first_example, first_note, stamp, stamp from pg_temp.clone_cards
  union all
  select gen_random_uuid(), v_user, card_id, 'second', second_text, second_transcription, second_example, second_note, stamp, stamp from pg_temp.clone_cards;

  insert into public.card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at)
  select card_id, v_user, v_box, 0, 0, false, stamp, stamp, stamp from pg_temp.clone_cards;

  insert into public.deck_curated_origins (deck_id, owner_id, curated_deck_id, curated_version) values (v_new, v_user, p_id, v_deck.version);
  -- Dropped here too (not only at commit) so a second clone in the same transaction can create them again.
  drop table pg_temp.clone_cards;
  drop table pg_temp.clone_decks;
  return v_new;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_clone_curated_deck(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_clone_curated_deck(p_id uuid) TO authenticated;

comment on function public.fc_content_clone_curated_deck(p_id uuid) is '
domain: content
primary_entity: curated_deck
purpose: Clone curated deck
reads: curated_decks, srs_boxes, content_sources, curated_cards
writes: none
access: authenticated
sync_impact: none
';
