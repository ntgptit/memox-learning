-- TOPIK II listening (paper): the 20 template groups approved one by one by the owner on 2026-11-23, inferred from the published 102nd exam
-- (docs/work/specs/topik-ii-listening-groups/). Every group: lead-in locked, audio required, optional transcript, no <보기>, no passage,
-- 4 options, 2 points. Groups 1~3 have picture options in 2 columns, groups 1~3 to 17~20 print no question text, groups 21~22 to 49~50 print it
-- (the author types it per exam). The section is looked up by format code, delivery and skill, never by id.

do $$
declare
  v_section public.exam_blueprint_sections;
  v_total integer;
  v_next integer := 1;
  v_group record;
begin
  select s.* into v_section
  from public.exam_blueprint_sections s
  join public.exam_blueprints b on b.id = s.blueprint_id and b.status = 'active'
  join public.exam_formats f on f.id = b.format_id
  where f.code = 'topik-ii' and f.delivery = 'pbt' and s.skill = 'listening'
  order by b.version desc
  limit 1;
  if v_section.id is null then
    raise exception 'no active TOPIK II paper listening section to attach the group templates to';
  end if;

  insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_transcript, option_kind, option_columns, prompt_mode)
  select v_section.id, v.position, v.label, v.first_question, v.question_count, v.instruction, true, v.option_kind, v.option_columns, v.prompt_mode
  from (values
    (1, '1~3', 1, 3, '※ [1～3] 다음을 듣고 가장 알맞은 그림 또는 그래프를 고르십시오.', 'image', 2, 'hidden'),
    (2, '4~8', 4, 5, '※ [4～8] 다음을 듣고 이어질 수 있는 말로 가장 알맞은 것을 고르십시오.', 'text', 1, 'hidden'),
    (3, '9~12', 9, 4, '※ [9～12] 다음을 듣고 __여자__가 이어서 할 행동으로 가장 알맞은 것을 고르십시오.', 'text', 1, 'hidden'),
    (4, '13~16', 13, 4, '※ [13～16] 다음을 듣고 들은 내용과 같은 것을 고르십시오.', 'text', 1, 'hidden'),
    (5, '17~20', 17, 4, '※ [17～20] 다음을 듣고 __남자__의 중심 생각으로 가장 알맞은 것을 고르십시오.', 'text', 1, 'hidden'),
    (6, '21~22', 21, 2, '※ [21～22] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (7, '23~24', 23, 2, '※ [23～24] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (8, '25~26', 25, 2, '※ [25～26] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (9, '27~28', 27, 2, '※ [27～28] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (10, '29~30', 29, 2, '※ [29～30] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (11, '31~32', 31, 2, '※ [31～32] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (12, '33~34', 33, 2, '※ [33～34] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (13, '35~36', 35, 2, '※ [35～36] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (14, '37~38', 37, 2, '※ [37～38] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (15, '39~40', 39, 2, '※ [39～40] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (16, '41~42', 41, 2, '※ [41～42] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (17, '43~44', 43, 2, '※ [43～44] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (18, '45~46', 45, 2, '※ [45～46] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (19, '47~48', 47, 2, '※ [47～48] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown'),
    (20, '49~50', 49, 2, '※ [49～50] 다음을 듣고 물음에 답하십시오.', 'text', 1, 'shown')
  ) as v(position, label, first_question, question_count, instruction, option_kind, option_columns, prompt_mode);

  select coalesce(sum(question_count), 0) into v_total from public.exam_blueprint_groups where section_id = v_section.id;
  if v_total <> v_section.question_count then
    raise exception 'template groups add up to % questions, the section has %', v_total, v_section.question_count;
  end if;
  for v_group in select first_question, question_count from public.exam_blueprint_groups where section_id = v_section.id order by position loop
    if v_group.first_question <> v_next then
      raise exception 'template group starts at question %, expected %', v_group.first_question, v_next;
    end if;
    v_next := v_next + v_group.question_count;
  end loop;
end;
$$;
