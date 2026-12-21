-- TOPIK paper, edition 35–64: the same layout as the 83rd exam on (sections, points, scale, template groups) with the lead-ins those rounds
-- print, the wording most of the 35th–64th papers share (owner's transcriptions; decided by the owner on 2026-12-03). Each active blueprint of
-- edition "83–" gets a twin: a new version of its format, effective earlier, with copied sections, scoring scale, bands and groups; then the
-- lead-ins that differ are set by label. Looked up by format code, delivery and skill, never by id.
-- Rollback: delete from public.exam_blueprints where edition = '35–64' (cascades to sections, groups and scales) once no exam uses them.

do $$
declare
  v_source record;
  v_blueprint uuid;
  v_section uuid;
  v_scale uuid;
  v_old_scale uuid;
  v_change record;
  v_count integer;
begin
  for v_source in
    select b.*, f.code as format_code, s.skill
    from public.exam_blueprints b
    join public.exam_formats f on f.id = b.format_id
    join public.exam_blueprint_sections s on s.blueprint_id = b.id
    where f.code in ('topik-i', 'topik-ii') and f.delivery = 'pbt' and b.status = 'active' and b.edition = '83–'
      and s.skill in ('listening', 'reading')
    order by f.code, s.skill
  loop
    if exists (
      select 1 from public.exam_blueprints b join public.exam_blueprint_sections s on s.blueprint_id = b.id
      where b.format_id = v_source.format_id and b.edition = '35–64' and s.skill = v_source.skill
    ) then
      raise exception 'the % % edition 35–64 exists already', v_source.format_code, v_source.skill;
    end if;

    insert into public.exam_blueprints (format_id, version, status, effective_from, regulation_note, edition)
    values (
      v_source.format_id, (select max(version) + 1 from public.exam_blueprints where format_id = v_source.format_id), 'active',
      date '2014-07-20', v_source.regulation_note, '35–64'
    )
    returning id into v_blueprint;

    insert into public.exam_blueprint_sections (blueprint_id, skill, position, question_count, duration_seconds, max_score, points, first_number)
    select v_blueprint, skill, position, question_count, duration_seconds, max_score, points, first_number
    from public.exam_blueprint_sections where blueprint_id = v_source.id
    returning id into v_section;

    insert into public.exam_blueprint_groups (
      section_id, position, label, first_question, question_count, instruction, has_example, has_passage, has_passage_image, has_transcript,
      question_content, question_contents, option_kind, option_columns, prompt_mode
    )
    select v_section, g.position, g.label, g.first_question, g.question_count, g.instruction, g.has_example, g.has_passage, g.has_passage_image,
      g.has_transcript, g.question_content, g.question_contents, g.option_kind, g.option_columns, g.prompt_mode
    from public.exam_blueprint_groups g join public.exam_blueprint_sections s on s.id = g.section_id
    where s.blueprint_id = v_source.id and g.active;

    for v_old_scale in select id from public.exam_scoring_scales where blueprint_id = v_source.id loop
      insert into public.exam_scoring_scales (blueprint_id, version)
      select v_blueprint, version from public.exam_scoring_scales where id = v_old_scale
      returning id into v_scale;
      insert into public.exam_scoring_bands (scale_id, level, min_total)
      select v_scale, level, min_total from public.exam_scoring_bands where scale_id = v_old_scale;
    end loop;

    for v_change in
      select v.label, v.instruction from (values
        ('topik-i', 'listening', '15~16', '※ [15～16] 다음 대화를 듣고 알맞은 그림을 고르십시오.'),
        ('topik-i', 'reading', '31~33', '※ [31～33] 무엇에 대한 이야기입니까? <보기>와 같이 알맞은 것을 고르십시오.'),
        ('topik-i', 'reading', '34~39', '※ [34～39] <보기>와 같이 (   )에 들어갈 가장 알맞은 것을 고르십시오.'),
        ('topik-i', 'reading', '43~45', '※ [43～45] 다음의 내용과 같은 것을 고르십시오.'),
        ('topik-i', 'reading', '46~48', '※ [46～48] 다음을 읽고 중심 생각을 고르십시오.'),
        ('topik-i', 'reading', '57~58', '※ [57～58] 다음을 순서대로 맞게 나열한 것을 고르십시오.'),
        ('topik-ii', 'listening', '1~3', '※ [1～3] 다음을 듣고 알맞은 그림을 고르십시오.'),
        ('topik-ii', 'listening', '4~8', '※ [4～8] 다음 대화를 잘 듣고 이어질 수 있는 말을 고르십시오.'),
        ('topik-ii', 'listening', '9~12', '※ [9～12] 다음 대화를 잘 듣고 __여자__가 이어서 할 행동으로 알맞은 것을 고르십시오.'),
        ('topik-ii', 'listening', '13~16', '※ [13～16] 다음을 듣고 내용과 일치하는 것을 고르십시오.'),
        ('topik-ii', 'listening', '17~20', '※ [17～20] 다음을 듣고 __남자__의 중심 생각을 고르십시오.'),
        ('topik-ii', 'listening', '37~38', '※ [37～38] 다음은 교양 프로그램입니다. 잘 듣고 물음에 답하십시오.'),
        ('topik-ii', 'listening', '39~40', '※ [39～40] 다음은 대담입니다. 잘 듣고 물음에 답하십시오.'),
        ('topik-ii', 'listening', '41~42', '※ [41～42] 다음은 강연입니다. 잘 듣고 물음에 답하십시오.'),
        ('topik-ii', 'listening', '43~44', '※ [43～44] 다음은 다큐멘터리입니다. 잘 듣고 물음에 답하십시오.'),
        ('topik-ii', 'listening', '45~46', '※ [45～46] 다음은 강연입니다. 잘 듣고 물음에 답하십시오.'),
        ('topik-ii', 'listening', '47~48', '※ [47～48] 다음은 대담입니다. 잘 듣고 물음에 답하십시오.'),
        ('topik-ii', 'listening', '49~50', '※ [49～50] 다음은 강연입니다. 잘 듣고 물음에 답하십시오.'),
        ('topik-ii', 'reading', '1~2', '※ [1～2] (   )에 들어갈 가장 알맞은 것을 고르십시오.'),
        ('topik-ii', 'reading', '3~4', '※ [3～4] 다음 밑줄 친 부분과 의미가 비슷한 것을 고르십시오.'),
        ('topik-ii', 'reading', '13~15', '※ [13～15] 다음을 순서대로 맞게 배열한 것을 고르십시오.'),
        ('topik-ii', 'reading', '16~18', '※ [16～18] 다음을 읽고 (   )에 들어갈 내용으로 가장 알맞은 것을 고르십시오.'),
        ('topik-ii', 'reading', '28~31', '※ [28～31] 다음을 읽고 (   )에 들어갈 내용으로 가장 알맞은 것을 고르십시오.'),
        ('topik-ii', 'reading', '32~34', '※ [32～34] 다음을 읽고 내용이 같은 것을 고르십시오.'),
        ('topik-ii', 'reading', '35~38', '※ [35～38] 다음 글의 주제로 가장 알맞은 것을 고르십시오.'),
        ('topik-ii', 'reading', '39~41', '※ [39～41] 다음 글에서 <보기>의 문장이 들어가기에 가장 알맞은 곳을 고르십시오.')
      ) as v(format_code, skill, label, instruction)
      where v.format_code = v_source.format_code and v.skill = v_source.skill
    loop
      update public.exam_blueprint_groups set instruction = v_change.instruction where section_id = v_section and active and label = v_change.label;
      get diagnostics v_count = row_count;
      if v_count <> 1 then
        raise exception 'no % % template % to give the 35–64 lead-in', v_source.format_code, v_source.skill, v_change.label;
      end if;
    end loop;
  end loop;
end;
$$;
