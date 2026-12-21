-- Master list of the language exams a template belongs to (TOPIK, JLPT, TOEIC, IELTS, HSK). Reference data: written by migrations
-- and the admin template screen, read through definer routines (RLS on, no policy, like exam_formats).
-- Rollback: drop table public.exam_types (nothing references it until 20261123100100).

create table public.exam_types (
  id uuid not null default gen_random_uuid(),
  code text not null,
  name text not null,
  sort_order integer not null,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  constraint exam_types_pkey primary key (id),
  constraint exam_types_code_key unique (code),
  constraint exam_types_code_format_check check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(code) <= 32),
  constraint exam_types_name_not_blank_check check (char_length(btrim(name)) between 1 and 80),
  constraint exam_types_sort_order_check check (sort_order > 0)
);

alter table public.exam_types enable row level security;

comment on table public.exam_types is 'The language exams a template can belong to. First dropdown of "create exam"; a type is listed only when it is active and has an active template.';
comment on column public.exam_types.code is 'Stable lowercase slug (topik, jlpt, ...); used in generated exam codes.';
comment on column public.exam_types.sort_order is 'Order in the dropdown, ascending.';
comment on column public.exam_types.active is 'false until the type has templates with official numbers; an inactive type is not offered.';

insert into public.exam_types (code, name, sort_order, active) values
  ('topik', 'TOPIK', 1, true),
  ('jlpt', 'JLPT', 2, false),
  ('toeic', 'TOEIC', 3, false),
  ('ielts', 'IELTS', 4, false),
  ('hsk', 'HSK', 5, false);
