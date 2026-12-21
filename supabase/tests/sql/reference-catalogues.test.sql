-- The reference catalogues a database built from migrations alone must hold (P1 of the admin catalogue roadmap), run by scripts/test-db.sh.
-- The rows are the production rows read on 2026-12-12: ids and codes are compared, because cards, decks and profiles point at the ids.

begin;

do $$
declare
  got text;
begin
  select string_agg(id || ':' || code, ' ' order by id) into got from public.languages;
  assert got = '1:en 2:vi 3:ja 4:ar 5:ko', format('languages are %s', got);

  select string_agg(id || ':' || code, ' ' order by id) into got from public.genders;
  assert got = '1:masculine 2:feminine 3:neuter 4:plural 5:common 6:masculine_plural 7:feminine_plural 8:neuter_plural 9:common_plural', format('genders are %s', got);

  select string_agg(id || ':' || code, ' ' order by id) into got from public.parts_of_speech;
  assert got = '1:verb 2:noun 3:adjective 4:adverb 5:pronoun 6:preposition 7:conjunction 8:interjection 9:article 10:prefix 11:suffix', format('parts of speech are %s', got);

  select string_agg(id || ':' || code || ':' || sort_order, ' ' order by id) into got from public.study_games;
  assert got = '1:review:1 2:match:2 3:guess:3 4:recall:4 5:fill:5', format('study games are %s', got);

  select string_agg(l.code || ':' || g.code, ' ' order by l.code, g.code) into got
    from public.language_genders lg
    join public.languages l on l.id = lg.language_id
    join public.genders g on g.id = lg.gender_id;
  assert got = 'ar:feminine ar:masculine', format('language genders are %s', got);

  assert (select text_direction from public.languages where code = 'ar') = 'rtl', 'Arabic is written right to left';
  assert (select count(*) from public.study_games where is_real_game) = 5, 'every study game is a real game';
end $$;

rollback;
select 'reference-catalogues: ok' as result;
