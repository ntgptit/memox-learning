-- The read model of stories: one index row per (visible chapter, visible language) carrying the hash and size of the document that
-- holds the whole chapter in that language (docs/product/features/stories-editions.md ED1..ED4, ED14, ED15, section 5.2). The document
-- itself lives in object storage under its hash; no chapter text is stored here. The per-paragraph tables stay the source of truth;
-- private.fc_stories_rebuild_chapter_editions adds and removes rows and writes content_hash and byte_size,
-- public.fc_stories_mark_chapter_edition_published writes the published_* columns.
-- Rollback plan: alter publication powersync drop table public.story_chapter_editions (after the sync config stops selecting it),
-- then drop table public.story_chapter_editions (nothing references it; every row can be rebuilt).
create table public.story_chapter_editions (
    chapter_id uuid not null,
    language_id smallint not null,
    story_id uuid not null,
    content_hash text not null,
    byte_size integer not null,
    published_hash text,
    published_byte_size integer,
    published_at timestamp with time zone,
    created_at timestamp with time zone default now() not null,
    updated_at timestamp with time zone default now() not null,
    constraint story_chapter_editions_pkey primary key (chapter_id, language_id),
    constraint story_chapter_editions_chapter_id_fkey foreign key (chapter_id) references public.story_chapters (id) on delete cascade,
    constraint story_chapter_editions_story_id_fkey foreign key (story_id) references public.stories (id) on delete cascade,
    constraint story_chapter_editions_language_id_fkey foreign key (language_id) references public.languages (id),
    constraint story_chapter_editions_content_hash_check check (content_hash ~ '^[0-9a-f]{64}$'),
    constraint story_chapter_editions_byte_size_check check (byte_size > 0),
    constraint story_chapter_editions_published_check check (
      (published_hash is null and published_byte_size is null and published_at is null)
      or (published_hash ~ '^[0-9a-f]{64}$' and published_byte_size > 0 and published_at is not null))
);

create index idx_story_chapter_editions__story_id_language_id on public.story_chapter_editions using btree (story_id, language_id);
create index idx_story_chapter_editions__language_id on public.story_chapter_editions using btree (language_id);
-- The publish queue, oldest first: the cron job asks every minute whether it is empty.
create index idx_story_chapter_editions__updated_at on public.story_chapter_editions using btree (updated_at)
    where published_hash is distinct from content_hash;

create trigger trg_story_chapter_editions__before_update before update on public.story_chapter_editions
    for each row execute function private.fc_common_set_updated_at_trigger();

-- A row exists only while its chapter and its language are shown to readers, so the policy repeats the chapter's visibility as
-- a second lock, not as the rule.
alter table public.story_chapter_editions enable row level security;
revoke all on table public.story_chapter_editions from public, anon, authenticated;
grant select on table public.story_chapter_editions to authenticated;
create policy story_chapter_editions__select__visible on public.story_chapter_editions for select to authenticated
    using (exists (select 1 from public.story_chapters c where c.id = chapter_id and c.is_visible));

comment on table public.story_chapter_editions is 'Read model index: one row per visible chapter and visible language (the story''s text language or a published translation language). The whole chapter in that language is one JSON document in object storage, named by its SHA-256; the row carries the hash the authoring tables give now and the hash readers are served. Derived from story_paragraphs and story_paragraph_translations by private.fc_stories_rebuild_chapter_editions; never edited by hand.';
comment on column public.story_chapter_editions.story_id is 'The chapter''s story, copied so the story_reading stream filters by story and language without a join.';
comment on column public.story_chapter_editions.content_hash is 'SHA-256 (hex) of the text of the document the authoring tables give now (private.fc_stories_get_chapter_edition_document, format v1). The rebuild writes a row only when it differs. Not synced.';
comment on column public.story_chapter_editions.byte_size is 'Bytes (UTF-8, uncompressed) of the document of content_hash. Not synced.';
comment on column public.story_chapter_editions.published_hash is 'SHA-256 of the document that is in object storage and served to readers; null until the first publication. Differs from content_hash while a changed document waits to be published.';
comment on column public.story_chapter_editions.published_byte_size is 'Bytes (UTF-8, uncompressed) of the document of published_hash.';
comment on column public.story_chapter_editions.published_at is 'When published_hash was recorded.';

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
