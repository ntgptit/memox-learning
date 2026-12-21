-- Every foreign key in public has an index that starts with its columns (WBS 6.7, migration 20261111050000), run by
-- scripts/test-db.sh on a database with every migration applied. A new foreign key without one fails here.
--
-- "Starts with its columns" ignores their order: an index on (owner_id, deck_id) serves the key (deck_id, owner_id), as the
-- baseline's owner-first indexes do. A partial index counts too: lookups by a key value never need the null rows.

begin;

do $$
declare
  v_missing text;
begin
  select string_agg(c.conrelid::regclass::text || ' (' || c.conname || ')', ', ' order by 1)
  into v_missing
  from pg_constraint c
  where c.contype = 'f'
    and c.connamespace = 'public'::regnamespace
    and not exists (
      select 1
      from pg_index i
      where i.indrelid = c.conrelid
        and (string_to_array(i.indkey::text, ' ')::int2[])[1:array_length(c.conkey, 1)] @> c.conkey
        and (string_to_array(i.indkey::text, ' ')::int2[])[1:array_length(c.conkey, 1)] <@ c.conkey
    );
  assert v_missing is null, 'foreign keys without an index: ' || coalesce(v_missing, '');
end $$;

rollback;
select 'foreign-key-indexes: ok' as result;
