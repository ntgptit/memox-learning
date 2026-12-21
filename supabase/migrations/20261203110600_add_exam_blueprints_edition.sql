-- The rounds a blueprint's layout and lead-ins belong to: TOPIK changed the wording of its lead-ins between the 64th and the 83rd exam, so a
-- format and skill can have one active blueprint per edition ("35–64", "83–"). Exams are grouped by the edition they follow, and the number of
-- editions shows how many times the paper changed. Null: the only edition of its format.
-- Rollback: alter table public.exam_blueprints drop column edition;
alter table public.exam_blueprints add column edition text;
alter table public.exam_blueprints add constraint exam_blueprints_edition_check check (edition is null or char_length(btrim(edition)) between 1 and 40);
comment on column public.exam_blueprints.edition is 'Rounds this layout belongs to, as the admin reads it after "Kỳ" (e.g. 35–64, 83–); null when the format has a single edition.';

update public.exam_blueprints b set edition = '83–'
from public.exam_formats f
where f.id = b.format_id and f.code in ('topik-i', 'topik-ii') and f.delivery = 'pbt' and b.status = 'active';
