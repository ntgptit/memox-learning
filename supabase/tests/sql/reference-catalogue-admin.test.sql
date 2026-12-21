-- Admin of the shared catalogues (P3a, docs/plans/2026-12-12-admin-catalogue-page-design.md), run by scripts/test-db.sh.
--   ...c1 admin  ...c2 editor  ...c3 learner

begin;

create schema t;
grant usage on schema t to public;
create function t.expect_error(stmt text, state text) returns void language plpgsql as $$
declare got text;
begin
  begin
    execute stmt;
  exception when others then
    got := sqlstate;
  end;
  if got is distinct from state then
    raise exception 'expected SQLSTATE % but got % for: %', state, coalesce(got, 'success'), stmt;
  end if;
end;
$$;

create function t.row(kind text, row_code text) returns jsonb language sql as $$
  select r from jsonb_array_elements(public.fc_reference_list_catalogue() -> kind) r where r ->> 'code' = row_code
$$;

-- 1. The new columns: labels filled for the seeded rows (the app's own strings), defaults keep a v1 insert working.
do $$
declare
  v_missing integer;
begin
  select count(*) into v_missing
  from public.parts_of_speech p
  left join (values
    ('verb', 'Động từ', 'Verb'), ('noun', 'Danh từ', 'Noun'), ('adjective', 'Tính từ', 'Adjective'), ('adverb', 'Trạng từ', 'Adverb'),
    ('pronoun', 'Đại từ', 'Pronoun'), ('preposition', 'Giới từ', 'Preposition'), ('conjunction', 'Liên từ', 'Conjunction'),
    ('interjection', 'Thán từ', 'Interjection'), ('article', 'Mạo từ', 'Article'), ('prefix', 'Tiền tố', 'Prefix'), ('suffix', 'Hậu tố', 'Suffix')
  ) as e(code, vi, en) on e.code = p.code
  where p.label_vi is distinct from e.vi or p.label_en is distinct from e.en or not p.is_active;
  assert v_missing = 0, format('every seeded part of speech carries the app labels and is active (%s wrong)', v_missing);

  select count(*) into v_missing
  from public.genders g
  left join (values
    ('masculine', 'Giống đực', 'Masculine'), ('feminine', 'Giống cái', 'Feminine'), ('neuter', 'Giống trung', 'Neuter'),
    ('plural', 'Số nhiều', 'Plural'), ('common', 'Giống chung', 'Common'), ('masculine_plural', 'Giống đực số nhiều', 'Masculine plural'),
    ('feminine_plural', 'Giống cái số nhiều', 'Feminine plural'), ('neuter_plural', 'Giống trung số nhiều', 'Neuter plural'),
    ('common_plural', 'Giống chung số nhiều', 'Common plural')
  ) as e(code, vi, en) on e.code = g.code
  where g.label_vi is distinct from e.vi or g.label_en is distinct from e.en or not g.is_active;
  assert v_missing = 0, format('every seeded gender carries the app labels and is active (%s wrong)', v_missing);

  assert (select bool_and(is_active) from public.languages), 'every seeded language is active';

  insert into public.parts_of_speech (id, code, abbreviation) values (900, 'v1_kind', 'v1.');
  insert into public.genders (id, code, abbreviation) values (900, 'v1_kind', 'v1');
  insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind) values (900, 'v1lang', 'V1', 'V1', 1, 1, 'ltr', 'language');
  assert (select label_vi = '' and label_en = '' and is_active from public.parts_of_speech where id = 900), 'a v1 insert gets empty labels and is active';
  assert (select label_vi = '' and label_en = '' and is_active from public.genders where id = 900), 'a v1 gender insert gets empty labels and is active';
  assert (select is_active from public.languages where id = 900), 'a v1 language insert is active';
  delete from public.parts_of_speech where id = 900;
  delete from public.genders where id = 900;
  delete from public.languages where id = 900;
end $$;

select t.expect_error($q$update public.parts_of_speech set label_vi = repeat('x', 61) where code = 'verb'$q$, '23514');
select t.expect_error($q$update public.genders set label_en = repeat('x', 61) where code = 'feminine'$q$, '23514');


insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000c1', 'admin'),
  ('00000000-0000-4000-8000-0000000000c2', 'editor');

-- A learner's Arabic → Vietnamese card whose Arabic side is feminine, and a noun card.
insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c3', 4, 2, 'Arabic');
insert into public.cards (id, owner_id, deck_id, part_of_speech_id) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000d1', 2);
insert into public.card_sides (id, owner_id, card_id, side, text) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000e1', 'first', 'مدرسة'),
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000e1', 'second', 'trường');
insert into public.card_side_genders (id, owner_id, card_side_id, gender_id) values
  ('00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000f1', 2);

-- 2. A learner and an editor cannot write; an editor can read.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c3', true);
do $$ begin
  perform t.expect_error($q$select public.fc_reference_list_catalogue()$q$, '42501');
  perform t.expect_error($q$select public.fc_reference_save_part_of_speech(null, 'particle', 'part.', 'Trợ từ', 'Particle', true)$q$, '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
do $$
declare c jsonb := public.fc_reference_list_catalogue();
begin
  assert jsonb_array_length(c -> 'languages') = 5 and jsonb_array_length(c -> 'parts_of_speech') = 11 and jsonb_array_length(c -> 'genders') = 9, 'an editor reads the three catalogues';
  perform t.expect_error($q$select public.fc_reference_save_language(null, 'de', 'German', 'Deutsch', 'de', 'deu', 'de-DE', 'ltr', 'language', 1, 50, true)$q$, '42501');
  perform t.expect_error($q$select public.fc_reference_save_part_of_speech(null, 'particle', 'part.', 'Trợ từ', 'Particle', true)$q$, '42501');
  perform t.expect_error($q$select public.fc_reference_save_gender(null, 'animate', 'an.', 'Động vật', 'Animate', true)$q$, '42501');
  perform t.expect_error($q$select public.fc_reference_set_language_genders(4::smallint, array[1]::smallint[])$q$, '42501');
end $$;

-- 3. An admin reads usage and the genders of each language.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c1', true);
do $$
declare c jsonb := public.fc_reference_list_catalogue();
begin
  assert (select l -> 'gender_ids' from jsonb_array_elements(c -> 'languages') l where l ->> 'code' = 'ar') = '[1, 2]'::jsonb, 'Arabic lists its two genders';
  assert (select (l ->> 'usage')::int from jsonb_array_elements(c -> 'languages') l where l ->> 'code' = 'ar') = 1, 'one deck uses Arabic';
  assert (select l -> 'gender_usage' from jsonb_array_elements(c -> 'languages') l where l ->> 'code' = 'ar') = '{"2": 1}'::jsonb, 'one Arabic card side is feminine, none masculine';
  assert (select l -> 'gender_usage' from jsonb_array_elements(c -> 'languages') l where l ->> 'code' = 'vi') = '{}'::jsonb, 'no Vietnamese side carries a gender';
  assert (select (p ->> 'usage')::int from jsonb_array_elements(c -> 'parts_of_speech') p where p ->> 'code' = 'noun') = 1, 'one card is a noun';
  assert (select (g ->> 'usage')::int from jsonb_array_elements(c -> 'genders') g where g ->> 'code' = 'feminine') = 1, 'one card side is feminine';
  assert (select p ->> 'label_vi' from jsonb_array_elements(c -> 'parts_of_speech') p where p ->> 'code' = 'verb') = 'Động từ', 'labels are listed';
  assert (select (l ->> 'is_active')::boolean from jsonb_array_elements(c -> 'languages') l where l ->> 'code' = 'en'), 'the state is listed';
end $$;

-- 4. Adding: new ids start at 1000, one after another; duplicate codes and bad fields are refused.
do $$
declare v_first smallint; v_second smallint;
begin
  v_first := public.fc_reference_save_language(null, 'de', 'German', 'Deutsch', 'de', 'deu', 'de-DE', 'ltr', 'language', 1, 50, true);
  v_second := public.fc_reference_save_language(null, 'fr', 'French', 'Français', 'fr', 'fra', 'fr-FR', 'ltr', 'language', 1, 50, true);
  assert v_first = 1000 and v_second = 1001, format('language ids %s, %s', v_first, v_second);
  assert public.fc_reference_save_part_of_speech(null, 'particle', 'part.', 'Trợ từ', 'Particle', true) = 1000, 'first new part of speech is 1000';
  assert public.fc_reference_save_gender(null, 'animate', 'an.', 'Động vật', 'Animate', true) = 1000, 'first new gender is 1000';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_limit => 200) where action in ('reference.language_created', 'reference.part_of_speech_created', 'reference.gender_created')) = 4, 'each add is audited once';
  assert (select after ->> 'code' from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.language_created' and target_id = '1000') = 'de', 'the audit row keeps the new row';
  perform t.expect_error($q$select public.fc_reference_save_language(null, 'de', 'German', 'Deutsch', null, null, null, 'ltr', 'language', 1, 50, true)$q$, '23505');
  perform t.expect_error($q$select public.fc_reference_save_part_of_speech(null, 'noun', 'n.', 'Danh từ', 'Noun', true)$q$, '23505');
  perform t.expect_error($q$select public.fc_reference_save_language(null, 'De', 'German', 'Deutsch', null, null, null, 'ltr', 'language', 1, 50, true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_language(null, 'nl', ' ', 'Nederlands', null, null, null, 'ltr', 'language', 1, 50, true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_language(null, 'nl', 'Dutch', 'Nederlands', 'nld', null, null, 'ltr', 'language', 1, 50, true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_language(null, 'nl', 'Dutch', 'Nederlands', null, 'nl', null, 'ltr', 'language', 1, 50, true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_language(null, 'nl', 'Dutch', 'Nederlands', null, null, null, 'down', 'language', 1, 50, true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_language(null, 'nl', 'Dutch', 'Nederlands', null, null, null, 'ltr', 'dialect', 1, 50, true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_language(null, 'nl', 'Dutch', 'Nederlands', null, null, null, 'ltr', 'language', -1, 50, true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_part_of_speech(null, 'x', 'x.', 'X', 'X', true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_part_of_speech(null, 'numeral', '', 'Số từ', 'Numeral', true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_part_of_speech(null, 'numeral', 'num.', '', 'Numeral', true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_part_of_speech(null, 'numeral', repeat('n', 13), 'Số từ', 'Numeral', true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_gender(null, 'animate2', 'an.', 'Động vật', ' ', true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_gender(null, 'animate2', 'an.', 'Động vật', repeat('a', 61), true)$q$, '22023');
end $$;

-- 5. Editing: the code is fixed, an unchanged save writes nothing, a real change is audited once with before and after.
do $$ begin
  perform public.fc_reference_save_part_of_speech(2::smallint, 'noun', 'n.', 'Danh từ', 'Noun', true);
  assert (select count(*) from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.part_of_speech_updated') = 0, 'an unchanged save is not audited';
  perform public.fc_reference_save_part_of_speech(2::smallint, 'noun', 'n.', 'Danh từ chung', 'Noun', false);
  assert (t.row('parts_of_speech', 'noun') ->> 'label_vi' = 'Danh từ chung' and not (t.row('parts_of_speech', 'noun') ->> 'is_active')::boolean), 'the part of speech changed and stopped';
  assert (select before ->> 'label_vi' = 'Danh từ' and after ->> 'label_vi' = 'Danh từ chung' from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.part_of_speech_updated'), 'before and after are kept';
  perform public.fc_reference_save_language(4::smallint, 'ar', 'Arabic', 'العربية', 'ar', 'ara', 'ar', 'rtl', 'language', 1, 80, false);
  assert not (t.row('languages', 'ar') ->> 'is_active')::boolean, 'a language in use can be stopped';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.language_updated') = 1, 'one audit row for the language';
  perform public.fc_reference_save_language(4::smallint, 'ar', 'Arabic', 'العربية', 'ar', 'ara', 'ar', 'rtl', 'language', 1, 80, false);
  assert (select count(*) from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.language_updated') = 1, 'an unchanged language save is not audited';
  perform public.fc_reference_save_gender(2::smallint, 'feminine', 'f', 'Giống cái', 'Feminine', true);
  assert (select count(*) from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.gender_updated') = 0, 'an unchanged gender is not audited';
  perform public.fc_reference_save_gender(2::smallint, 'feminine', 'fem.', 'Giống cái', 'Feminine', true);
  assert t.row('genders', 'feminine') ->> 'abbreviation' = 'fem.', 'the gender changed';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.gender_updated') = 1, 'a real gender change is audited once';
  assert (select before ->> 'abbreviation' = 'f' and after ->> 'abbreviation' = 'fem.' from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.gender_updated'), 'the gender audit keeps before and after';
  perform t.expect_error($q$select public.fc_reference_save_gender(2::smallint, 'female', 'f', 'Giống cái', 'Feminine', true)$q$, '22023');
  assert t.row('genders', 'female') is null, 'the refused code change renamed nothing';
  perform t.expect_error($q$select public.fc_reference_save_part_of_speech(2::smallint, 'nouns', 'n.', 'Danh từ', 'Noun', true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_language(4::smallint, 'arb', 'Arabic', 'العربية', 'ar', 'ara', 'ar', 'rtl', 'language', 1, 80, true)$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_save_gender(999::smallint, 'ghost', 'g', 'Ma', 'Ghost', true)$q$, '22023');
end $$;

-- 6. Genders of a language: a gender a card of that language uses cannot be removed; an unused one can.
do $$ begin
  perform t.expect_error($q$select public.fc_reference_set_language_genders(4::smallint, array[1]::smallint[])$q$, '23503');
  assert t.row('languages', 'ar') -> 'gender_ids' = '[1, 2]'::jsonb, 'the refused change left the genders as they were';
  perform public.fc_reference_set_language_genders(4::smallint, array[2, 3]::smallint[]);
  assert t.row('languages', 'ar') -> 'gender_ids' = '[2, 3]'::jsonb, 'masculine removed, neuter added';
  assert (select before -> 'gender_ids' = '[1, 2]'::jsonb and after -> 'gender_ids' = '[2, 3]'::jsonb from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.language_genders_changed'), 'the change is audited with before and after';
  perform public.fc_reference_set_language_genders(4::smallint, array[3, 2, 2]::smallint[]);
  assert (select count(*) from public.fc_admin_list_audit_logs(p_limit => 200) where action = 'reference.language_genders_changed') = 1, 'the same set in another order changes nothing';
  perform public.fc_reference_set_language_genders(2::smallint, array[1]::smallint[]);
  assert t.row('languages', 'vi') -> 'gender_ids' = '[1]'::jsonb, 'Vietnamese side of the card does not block: the card uses feminine on its Arabic side';
  perform public.fc_reference_set_language_genders(2::smallint, array[]::smallint[]);
end $$;

-- 6b. A gender used on the Vietnamese side blocks removing it from Vietnamese only, not from Arabic.
do $$ begin
  perform public.fc_reference_set_language_genders(2::smallint, array[3]::smallint[]);
  assert t.row('languages', 'ar') -> 'gender_ids' = '[2, 3]'::jsonb, 'Arabic and Vietnamese both offer neuter';
end $$;
reset role;
insert into public.card_side_genders (id, owner_id, card_side_id, gender_id) values
  ('00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000f2', 3);
set local role authenticated;
do $$ begin
  perform public.fc_reference_set_language_genders(4::smallint, array[2]::smallint[]);
  assert t.row('languages', 'ar') -> 'gender_ids' = '[2]'::jsonb, 'neuter leaves Arabic: no Arabic side carries it';
  perform t.expect_error($q$select public.fc_reference_set_language_genders(2::smallint, array[]::smallint[])$q$, '23503');
  assert t.row('languages', 'vi') -> 'gender_ids' = '[3]'::jsonb, 'neuter stays on Vietnamese: the Vietnamese side carries it';
end $$;

do $$ begin
  perform t.expect_error($q$select public.fc_reference_set_language_genders(4::smallint, array[2, 77]::smallint[])$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_set_language_genders(999::smallint, array[1]::smallint[])$q$, '22023');
  perform t.expect_error($q$select public.fc_reference_set_language_genders(4::smallint, null)$q$, '22023');
end $$;

rollback;
select 'reference-catalogue-admin: ok' as result;
