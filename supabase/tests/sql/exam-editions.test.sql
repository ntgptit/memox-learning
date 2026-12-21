-- Editions of the TOPIK paper (migrations 20261203110600..110900), run by scripts/test-db.sh:
--  - each level and skill has a 35–64 twin of its 83– blueprint: same sections, points, scale, bands and groups; only the lead-ins those
--    rounds print differ;
--  - TOPIK II reading 9~12 is one template group in both editions (two graphs then two texts), 11~12 is retired;
--  - the frame lists carry the edition, newest first.

begin;

create schema t;
grant usage on schema t to public;
create function t.section(p_code text, p_skill text, p_edition text) returns uuid language sql security definer set search_path = '' as $$
  select s.id from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id join public.exam_blueprint_sections s on s.blueprint_id = b.id
  where f.code = p_code and f.delivery = 'pbt' and s.skill = p_skill and b.status = 'active' and b.edition = p_edition
$$;
create function t.lead_in(p_code text, p_skill text, p_edition text, p_label text) returns text language sql security definer set search_path = '' as $$
  select instruction from public.exam_blueprint_groups where section_id = t.section(p_code, p_skill, p_edition) and active and label = p_label
$$;
grant execute on all functions in schema t to public;

do $$
declare
  v_pair record;
  v_new uuid;
  v_old uuid;
begin
  for v_pair in select * from (values ('topik-i', 'listening'), ('topik-i', 'reading'), ('topik-ii', 'listening'), ('topik-ii', 'reading')) as v(code, skill) loop
    v_new := t.section(v_pair.code, v_pair.skill, '83–');
    v_old := t.section(v_pair.code, v_pair.skill, '35–64');
    assert v_new is not null and v_old is not null, format('%s %s has both editions', v_pair.code, v_pair.skill);
    assert (select (question_count, duration_seconds, max_score, points, first_number) from public.exam_blueprint_sections where id = v_new)
      = (select (question_count, duration_seconds, max_score, points, first_number) from public.exam_blueprint_sections where id = v_old),
      format('%s %s: the same section', v_pair.code, v_pair.skill);
    assert not exists (
      (select position, label, first_question, question_count, has_example, has_passage, has_passage_image, has_transcript, question_content,
         question_contents, option_kind, option_columns, prompt_mode from public.exam_blueprint_groups where section_id = v_new and active)
      except
      (select position, label, first_question, question_count, has_example, has_passage, has_passage_image, has_transcript, question_content,
         question_contents, option_kind, option_columns, prompt_mode from public.exam_blueprint_groups where section_id = v_old and active)
    ) and (select count(*) from public.exam_blueprint_groups where section_id = v_new and active)
        = (select count(*) from public.exam_blueprint_groups where section_id = v_old and active),
      format('%s %s: the same groups', v_pair.code, v_pair.skill);
    assert (
      select array_agg(d.level || ':' || d.min_total order by d.level) from public.exam_scoring_bands d join public.exam_scoring_scales c on c.id = d.scale_id
      join public.exam_blueprint_sections s on s.blueprint_id = c.blueprint_id where s.id = v_new
    ) is not distinct from (
      select array_agg(d.level || ':' || d.min_total order by d.level) from public.exam_scoring_bands d join public.exam_scoring_scales c on c.id = d.scale_id
      join public.exam_blueprint_sections s on s.blueprint_id = c.blueprint_id where s.id = v_old
    ), format('%s %s: the same scale', v_pair.code, v_pair.skill);
  end loop;

  -- The lead-ins of the 35–64 rounds.
  assert t.lead_in('topik-i', 'listening', '35–64', '15~16') = '※ [15～16] 다음 대화를 듣고 알맞은 그림을 고르십시오.', 'TOPIK I listening 15~16';
  assert t.lead_in('topik-i', 'listening', '35–64', '1~4') = t.lead_in('topik-i', 'listening', '83–', '1~4'), 'an unchanged lead-in is shared';
  assert t.lead_in('topik-i', 'reading', '35–64', '31~33') = '※ [31～33] 무엇에 대한 이야기입니까? <보기>와 같이 알맞은 것을 고르십시오.', 'TOPIK I reading 31~33';
  assert t.lead_in('topik-ii', 'listening', '35–64', '43~44') = '※ [43～44] 다음은 다큐멘터리입니다. 잘 듣고 물음에 답하십시오.', 'TOPIK II listening 43~44';
  assert t.lead_in('topik-ii', 'reading', '35–64', '39~41') = '※ [39～41] 다음 글에서 <보기>의 문장이 들어가기에 가장 알맞은 곳을 고르십시오.', 'TOPIK II reading 39~41';
  assert (
    select count(*) from public.exam_blueprint_groups o join public.exam_blueprint_groups n on n.label = o.label and n.active
    where o.section_id in (select t.section(c, k, '35–64') from (values ('topik-i', 'listening'), ('topik-i', 'reading'), ('topik-ii', 'listening'), ('topik-ii', 'reading')) v(c, k))
      and o.active and n.section_id = (select t.section(f.code, s.skill, '83–') from public.exam_blueprint_sections s join public.exam_blueprints b on b.id = s.blueprint_id
        join public.exam_formats f on f.id = b.format_id where s.id = o.section_id)
      and n.instruction <> o.instruction
  ) = 26, 'twenty-six lead-ins differ between the editions';

  -- TOPIK II reading 9~12 in both editions.
  assert t.lead_in('topik-ii', 'reading', '83–', '9~12') = '※ [9～12] 다음 글 또는 그래프의 내용과 같은 것을 고르십시오.', 'one 9~12 lead-in';
  assert (select question_contents from public.exam_blueprint_groups where section_id = t.section('topik-ii', 'reading', '35–64') and active and label = '9~12')
    = array['image', 'image', 'text', 'text'], 'the 35–64 twin has the same 9~12';
  assert not exists (select 1 from public.exam_blueprint_groups where label = '11~12' and active and section_id in (t.section('topik-ii', 'reading', '83–'), t.section('topik-ii', 'reading', '35–64'))),
    '11~12 is retired';
end $$;

-- The frame lists, read by a signed-in admin.
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000f1', 'admin@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000f1', 'admin');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f1', true);

do $$
declare
  v_frames jsonb := public.fc_exams_list_template_frames();
  v_plain jsonb := public.fc_exams_list_frames();
begin
  assert (select string_agg(e ->> 'edition', ',') from jsonb_array_elements(v_frames) e where e ->> 'level_code' = 'ii' and e ->> 'skill' = 'reading')
    = '83–,35–64', 'template frames: the newest edition first';
  assert (select string_agg(e ->> 'edition', ',') from jsonb_array_elements(v_plain) e where e ->> 'format_code' = 'topik-i' and e ->> 'skill' = 'listening')
    = '83–,35–64', 'frames: the newest edition first';
end $$;

rollback;
select 'exam-editions: ok' as result;
