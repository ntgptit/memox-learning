-- A format (exam_formats) now says which exam it belongs to and which level, besides the delivery (paper or computer).
-- Columns are nullable and are not in the PowerSync sync config (it selects its columns explicitly), so offline clients are unaffected.
-- Rollback: drop the three columns and the index.

alter table public.exam_formats
  add column type_id uuid,
  add column level_code text,
  add column level_name text;

alter table public.exam_formats
  add constraint exam_formats_type_id_fkey foreign key (type_id) references public.exam_types (id),
  add constraint exam_formats_level_code_check check (level_code is null or (level_code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(level_code) <= 16)),
  add constraint exam_formats_level_name_check check (level_name is null or char_length(btrim(level_name)) between 1 and 40),
  add constraint exam_formats_level_pair_check check ((level_code is null) = (level_name is null));

create unique index idx_exam_formats__type_level_delivery on public.exam_formats (type_id, coalesce(level_code, ''), delivery) where type_id is not null;

comment on column public.exam_formats.type_id is 'The exam (TOPIK, ...) this format belongs to; null for a format not yet classified.';
comment on column public.exam_formats.level_code is 'Level slug inside the exam (i, ii, n1, ...); null when the exam has no levels (IELTS).';
comment on column public.exam_formats.level_name is 'Level label shown in the dropdown (TOPIK I, ...); null together with level_code.';
