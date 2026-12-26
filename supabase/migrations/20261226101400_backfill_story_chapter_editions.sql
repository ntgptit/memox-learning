-- Build the index rows of every chapter readers see today, then prove the read model matches the authoring tables
-- (docs/product/features/stories-editions.md section 6, AC-ED01). Measured on production 2026-12-26: 694 chapters, 1388 editions,
-- about 25 s to build the documents for their hashes and as long again to validate, so the statement timeout (120 s there) is
-- lifted for this file only. It writes 1388 small rows and no chapter text; every row then waits for its first publication.
-- Rollback plan: delete from public.story_chapter_editions (every row can be rebuilt).
set statement_timeout = '30min';

do $$
declare
  v_chapter uuid;
  v_rows integer := 0;
  v_problems integer;
begin
  for v_chapter in select c.id from public.story_chapters c where c.is_visible order by c.story_id, c."position" loop
    v_rows := v_rows + private.fc_stories_rebuild_chapter_editions(v_chapter);
  end loop;
  select count(*) into v_problems from private.fc_stories_validate_chapter_editions();
  if v_problems > 0 then
    raise exception 'story_chapter_editions: % edition(s) do not match the authoring tables', v_problems;
  end if;
  raise notice 'story_chapter_editions: % row(s) built', v_rows;
end;
$$;

reset statement_timeout;
