-- The picture a user chose for a storie from the default set of 30 (ADR 0008, ADR 0009, WBS 24.N5). null = not chosen: the app shows the
-- picture the id points to, so every existing row keeps the picture it shows today (no backfill). Adding a nullable column without a default
-- only changes the catalogue; the check scans the table once, every value being null.
-- Rollback plan (ADR 0009, Hệ quả): stop reading and writing the column in the app and drop it from powersync/sync-config.yaml first, then
-- alter table public.stories drop column illustration_key (the chosen pictures are lost).
alter table public.stories add column illustration_key smallint;
alter table public.stories add constraint stories_illustration_key_range_check check (illustration_key between 1 and 30);
comment on column public.stories.illustration_key is 'Picture chosen from the default set of 30 (keys 1..30, stable; ADR 0008, 0009). null = the picture the id points to. Written by a content editor, through fc_stories_set_story_illustration; an uploaded cover still wins.';
