-- The read model of stories: one row per (visible chapter, visible language) holding the whole chapter in that language
-- (docs/product/features/stories-editions.md ED1..ED4, section 5.2). The per-paragraph tables stay the source of truth;
-- private.fc_stories_rebuild_chapter_editions is the only writer.
-- Rollback plan: alter publication powersync drop table public.story_chapter_editions (after the sync config stops selecting it),
-- then drop table public.story_chapter_editions (nothing references it; every row can be rebuilt).
create table public.story_chapter_editions (
    chapter_id uuid not null,
    language_id smallint not null,
    story_id uuid not null,
    document jsonb not null,
    content_hash text not null,
    created_at timestamp with time zone default now() not null,
    updated_at timestamp with time zone default now() not null,
    constraint story_chapter_editions_pkey primary key (chapter_id, language_id),
    constraint story_chapter_editions_chapter_id_fkey foreign key (chapter_id) references public.story_chapters (id) on delete cascade,
    constraint story_chapter_editions_story_id_fkey foreign key (story_id) references public.stories (id) on delete cascade,
    constraint story_chapter_editions_language_id_fkey foreign key (language_id) references public.languages (id),
    constraint story_chapter_editions_document_check check (jsonb_typeof(document) = 'object' and jsonb_typeof(document -> 'blocks') = 'array')
);

create index idx_story_chapter_editions__story_id_language_id on public.story_chapter_editions using btree (story_id, language_id);
create index idx_story_chapter_editions__language_id on public.story_chapter_editions using btree (language_id);

create trigger trg_story_chapter_editions__before_update before update on public.story_chapter_editions
    for each row execute function private.fc_common_set_updated_at_trigger();

-- Written only by the rebuild function. A row exists only while its chapter and its language are shown to readers, so the
-- policy repeats the chapter's visibility as a second lock, not as the rule.
alter table public.story_chapter_editions enable row level security;
revoke all on table public.story_chapter_editions from public, anon, authenticated;
grant select on table public.story_chapter_editions to authenticated;
create policy story_chapter_editions__select__visible on public.story_chapter_editions for select to authenticated
    using (exists (select 1 from public.story_chapters c where c.id = chapter_id and c.is_visible));

comment on table public.story_chapter_editions is 'Read model: the whole text of one visible chapter in one visible language (the story''s text language or a published translation language) as one JSON document. Derived from story_paragraphs and story_paragraph_translations by private.fc_stories_rebuild_chapter_editions; never edited by hand.';
comment on column public.story_chapter_editions.story_id is 'The chapter''s story, copied so the story_reading stream filters by story and language without a join.';
comment on column public.story_chapter_editions.document is 'Format v1: {v, translated, total, blocks: [{id, pos, kind, text?, marks?, n?, src?, asset_id?, caption?}]}. A translated block carries the translation and n = the length of the original text; an untranslated block of a translation carries the original text and src = true.';
comment on column public.story_chapter_editions.content_hash is 'md5 of document::text; the rebuild writes a row only when it differs, so an unchanged chapter is not sent to devices again.';
comment on column public.story_chapter_editions.updated_at is 'Changes only when the document changes.';

alter publication powersync add table public.story_chapter_editions;

-- The PowerSync replication role reads every table of the publication (see 20261207160000_add_powersync_select_grants.sql).
do $$
declare
  v_role name;
begin
  for v_role in select r.rolname from pg_roles r where r.rolname like 'powersync\_%' loop
    execute format('grant select on table public.story_chapter_editions to %I', v_role);
  end loop;
end;
$$;
