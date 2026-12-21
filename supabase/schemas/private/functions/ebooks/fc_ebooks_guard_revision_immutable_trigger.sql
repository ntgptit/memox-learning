CREATE OR REPLACE FUNCTION private.fc_ebooks_guard_revision_immutable_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  raise exception '% is immutable', tg_table_name using errcode = '23514';
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_guard_revision_immutable_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_guard_revision_immutable_trigger() is '
domain: ebooks
primary_entity: ebook_chapter_revision
purpose: Trigger: reject UPDATE and DELETE on immutable ebook revision tables
reads: none
writes: none
access: trigger
sync_impact: none
';
