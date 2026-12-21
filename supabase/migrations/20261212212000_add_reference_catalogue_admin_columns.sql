-- Columns the admin catalogue page needs (P3a, docs/plans/2026-12-12-admin-catalogue-page-design.md section 5.1):
-- is_active on languages, parts_of_speech and genders (a stopped row leaves the pickers, nothing is deleted: ADM-CAT-03),
-- and the Vietnamese and English labels of parts of speech and genders, read by the app instead of its own strings (ADM-CAT-05).
-- Every new column has a default, so StudyBloom v1, which inserts without them, keeps working.
-- The publication powersync lists these tables without a column list: new columns replicate without altering it.
-- The labels of the seeded rows are the app's strings card.partOfSpeech.* and card.gender.*; a label already set is kept.
-- Rollback plan (after powersync/sync-config.yaml stops selecting them):
--   alter table public.languages drop column is_active;
--   alter table public.parts_of_speech drop column is_active, drop column label_vi, drop column label_en;
--   alter table public.genders drop column is_active, drop column label_vi, drop column label_en;

alter table public.languages
  add column is_active boolean not null default true;

alter table public.parts_of_speech
  add column is_active boolean not null default true,
  add column label_vi text not null default '',
  add column label_en text not null default '',
  add constraint parts_of_speech_label_vi_check check (char_length(label_vi) <= 60),
  add constraint parts_of_speech_label_en_check check (char_length(label_en) <= 60);

alter table public.genders
  add column is_active boolean not null default true,
  add column label_vi text not null default '',
  add column label_en text not null default '',
  add constraint genders_label_vi_check check (char_length(label_vi) <= 60),
  add constraint genders_label_en_check check (char_length(label_en) <= 60);

update public.parts_of_speech p
set label_vi = case when p.label_vi = '' then e.vi else p.label_vi end,
    label_en = case when p.label_en = '' then e.en else p.label_en end
from (values
  ('verb', 'Động từ', 'Verb'), ('noun', 'Danh từ', 'Noun'), ('adjective', 'Tính từ', 'Adjective'), ('adverb', 'Trạng từ', 'Adverb'),
  ('pronoun', 'Đại từ', 'Pronoun'), ('preposition', 'Giới từ', 'Preposition'), ('conjunction', 'Liên từ', 'Conjunction'),
  ('interjection', 'Thán từ', 'Interjection'), ('article', 'Mạo từ', 'Article'), ('prefix', 'Tiền tố', 'Prefix'), ('suffix', 'Hậu tố', 'Suffix')
) as e(code, vi, en)
where e.code = p.code and (p.label_vi = '' or p.label_en = '');

update public.genders g
set label_vi = case when g.label_vi = '' then e.vi else g.label_vi end,
    label_en = case when g.label_en = '' then e.en else g.label_en end
from (values
  ('masculine', 'Giống đực', 'Masculine'), ('feminine', 'Giống cái', 'Feminine'), ('neuter', 'Giống trung', 'Neuter'),
  ('plural', 'Số nhiều', 'Plural'), ('common', 'Giống chung', 'Common'), ('masculine_plural', 'Giống đực số nhiều', 'Masculine plural'),
  ('feminine_plural', 'Giống cái số nhiều', 'Feminine plural'), ('neuter_plural', 'Giống trung số nhiều', 'Neuter plural'),
  ('common_plural', 'Giống chung số nhiều', 'Common plural')
) as e(code, vi, en)
where e.code = g.code and (g.label_vi = '' or g.label_en = '');
