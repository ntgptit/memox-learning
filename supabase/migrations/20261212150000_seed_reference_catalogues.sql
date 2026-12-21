-- Seeds the reference catalogues (languages, genders, language_genders, parts_of_speech, study_games) with the production rows, so a database built from migrations alone matches production; existing rows are kept.
-- The rows were read from production on 2026-12-12. Ids are the production ids: cards, decks and profiles point at them.

insert into public.languages
  (id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind)
values
  (1, 'en', 'eng', 'en', 'English',    'English',    'en-US', 1, 100, 'ltr', 'language'),
  (2, 'vi', 'vie', 'vi', 'Vietnamese', 'Tiếng Việt', 'vi-VN', 1, 100, 'ltr', 'language'),
  (3, 'ja', 'jpn', 'ja', 'Japanese',   '日本語',      'ja-JP', 1, 90,  'ltr', 'language'),
  (4, 'ar', 'ara', 'ar', 'Arabic',     'العربية',     'ar',    1, 80,  'rtl', 'language'),
  (5, 'ko', 'kor', 'ko', 'Korean',     '한국어',      'ko-KR', 1, 90,  'ltr', 'language')
on conflict do nothing;

-- Grammatical genders: the nine values a word's gender can take; the abbreviation is what the card editor shows on a chip.
insert into public.genders (id, code, abbreviation) values
  (1, 'masculine',        'm'),
  (2, 'feminine',         'f'),
  (3, 'neuter',           'n'),
  (4, 'plural',           'pl'),
  (5, 'common',           'c'),
  (6, 'masculine_plural', 'm.pl'),
  (7, 'feminine_plural',  'f.pl'),
  (8, 'neuter_plural',    'n.pl'),
  (9, 'common_plural',    'c.pl')
on conflict do nothing;

-- Which genders a language has, joined by code so the rows are right where a language id differs from production.
-- A language with none shows no gender choice on a card.
insert into public.language_genders (language_id, gender_id)
select l.id, g.id
from (values ('ar', 'masculine'), ('ar', 'feminine')) as v(language_code, gender_code)
join public.languages l on l.code = v.language_code
join public.genders g on g.code = v.gender_code
on conflict do nothing;

insert into public.parts_of_speech (id, code, abbreviation) values
  (1,  'verb',         'v.'),
  (2,  'noun',         'n.'),
  (3,  'adjective',    'adj.'),
  (4,  'adverb',       'adv.'),
  (5,  'pronoun',      'pron.'),
  (6,  'preposition',  'prep.'),
  (7,  'conjunction',  'conj.'),
  (8,  'interjection', 'interj.'),
  (9,  'article',      'art.'),
  (10, 'prefix',       'pref.'),
  (11, 'suffix',       'suff.')
on conflict do nothing;

-- The study games the app has code for; neither added nor removed by data.
insert into public.study_games (id, code, sort_order, is_real_game) values
  (1, 'review', 1, true),
  (2, 'match',  2, true),
  (3, 'guess',  3, true),
  (4, 'recall', 4, true),
  (5, 'fill',   5, true)
on conflict do nothing;
