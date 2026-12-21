-- Question numbers as the paper prints them (owner 2026-12-03): a section numbers its questions from its first_number (TOPIK I reading: 31..70) in
-- what authors and learners read; inside, an exam still counts from 1 (points, template ranges). A published version carries audio_mode in its
-- exam and first_number in its sections. Template groups give the authoring screen has_example, question_contents and their own lead-in, and the
-- publish check asks for the <보기> of a template that has one (example_missing) and checks the content of every question by its own entry.
-- Definitions: supabase/schemas/public/functions/exams/{fc_exams_get_number_offset, fc_exams_get_paper_number, fc_exams_get_authoring,
-- fc_exams_check_exam, fc_exams_set_answers, fc_exams_build_snapshot_base, fc_exams_index_version, fc_exams_list_scope_groups, fc_exams_get_exam_report}.sql
-- Rollback plan: restore the previous bodies (migrations 20261123101700, 20261123102900, the ones that created the others), drop the two new functions.

CREATE OR REPLACE FUNCTION public.fc_exams_get_number_offset(p_exam uuid) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((public.fc_exams_get_section(p_exam)).first_number, 1) - 1
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_number_offset(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_number_offset(p_exam uuid) is '
domain: exams
primary_entity: number_offset
purpose: What to add to the place of a question in an exam (from 1) to get the number the paper prints on it (TOPIK I reading: 30)
reads: exams, exam_blueprint_sections
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_get_paper_number(p_snapshot jsonb, p_overall integer) RETURNS integer
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  -- The paper's number of the question at place p_overall (from 1) of a published version: the numbers run on through the whole exam (one number per
  -- question of a version) from the first number of its first section (TOPIK I reading alone: 31..70). A version published before first_number counts from 1.
  select p_overall + coalesce((
    select (s ->> 'first_number')::integer - 1
    from jsonb_array_elements(p_snapshot -> 'sections') with ordinality as x(s, n)
    order by x.n
    limit 1), 0)
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_paper_number(p_snapshot jsonb, p_overall integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_paper_number(p_snapshot jsonb, p_overall integer) is '
domain: exams
primary_entity: paper_number
purpose: The number the paper prints on the question at a place of a published version
reads: none
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_get_authoring(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_section public.exam_blueprint_sections;
  v_offset integer;
begin
  perform public.fc_exams_assert_exam_writable(p_id);
  select * into v_exam from public.exams where id = p_id;
  v_section := public.fc_exams_get_section(p_id);
  -- Numbers are the paper's: an exam counts its questions from 1, the paper from the section's first number (TOPIK I reading: 31).
  v_offset := v_section.first_number - 1;
  return jsonb_build_object(
    'exam', jsonb_build_object(
      'id', v_exam.id, 'title', v_exam.title, 'code', v_exam.code, 'status', v_exam.status, 'audio_mode', v_exam.audio_mode,
      'audio_media', public.fc_exams_get_authoring_media(v_exam.audio_media_id),
      'personal', v_exam.owner_user_id is not null or v_exam.owner_org_id is not null),
    'frame', (
      select jsonb_build_object(
        'format_code', f.code, 'format_name', f.name, 'skill', v_section.skill, 'question_count', v_section.question_count,
        'duration_seconds', v_section.duration_seconds, 'max_score', v_section.max_score, 'points', to_jsonb(v_section.points), 'first_number', v_section.first_number)
      from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id where b.id = v_exam.blueprint_id),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', g.id, 'template_group_id', g.template_group_id, 'position', i.position,
          'template', (
            select jsonb_build_object(
              'label', tg.label, 'question_count', tg.question_count, 'has_passage', tg.has_passage, 'has_passage_image', tg.has_passage_image,
              'has_transcript', tg.has_transcript, 'question_content', tg.question_content,
              'question_contents', to_jsonb(tg.question_contents), 'has_example', tg.has_example, 'instruction', tg.instruction)
            from public.exam_blueprint_groups tg where tg.id = g.template_group_id),
          'first_number', v_offset + 1 + coalesce((
            select count(*) from public.exam_items pi join public.questions pq on pq.group_id = pi.group_id
            where pi.exam_id = p_id and pi.position < i.position and pq.status <> 'retired'), 0),
          'instruction', g.instruction, 'example', g.example, 'body', g.body, 'transcript', g.transcript,
          'media', public.fc_exams_get_authoring_media(g.media_id), 'audio_start_ms', g.audio_start_ms,
          'option_kind', g.option_kind, 'option_columns', g.option_columns, 'prompt_mode', g.prompt_mode, 'source_id', g.source_id,
          'questions', coalesce((
            select jsonb_agg(jsonb_build_object(
                'id', q.id, 'number', v_offset + public.fc_exams_get_question_number(p_id, q.id), 'type', q.type, 'prompt', q.prompt,
                'stem_boxes', to_jsonb(q.stem_boxes), 'media', public.fc_exams_get_authoring_media(q.media_id), 'points', q.points,
                'options', coalesce((
                  select jsonb_agg(jsonb_build_object('body', o.body, 'media', public.fc_exams_get_authoring_media(o.media_id)) order by o.position)
                  from public.question_options o where o.question_id = q.id), '[]'::jsonb),
                'correct', case when q.type = 'mcq' then k.correct end,
                'accepted', case when q.type = 'fill' then k.correct end,
                'explanation', coalesce(k.explanation, ''),
                'tag_ids', coalesce((select jsonb_agg(t.tag_id order by t.tag_id) from public.question_tags t where t.question_id = q.id), '[]'::jsonb))
              order by q.position)
            from public.questions q left join public.question_answer_keys k on k.question_id = q.id
            where q.group_id = g.id and q.status <> 'retired'), '[]'::jsonb))
        order by i.position)
      from public.exam_items i join public.question_groups g on g.id = i.group_id
      where i.exam_id = p_id), '[]'::jsonb));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_authoring(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_authoring(p_id uuid) TO authenticated;

comment on function public.fc_exams_get_authoring(p_id uuid) is '
domain: exams
primary_entity: authoring
purpose: Get authoring
reads: exams, exam_blueprints, exam_formats, exam_items, questions, question_options, question_tags, question_answer_keys, question_groups
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_check_exam(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_base jsonb := public.fc_exams_check_base(p_id);
  v_issues jsonb;
  -- The numbers an issue names are the paper's (TOPIK I reading: 31..70).
  v_offset integer := public.fc_exams_get_number_offset(p_id);
begin
  v_issues := coalesce((
    select jsonb_agg(i order by n) from jsonb_array_elements(v_base -> 'issues') with ordinality as x(i, n)
    where i ->> 'code' <> 'question_not_approved'
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'answer_missing', 'position', i.position, 'number', v_offset + public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.questions q on q.group_id = i.group_id
    where i.exam_id = p_id and q.status <> 'retired'
      and not exists (select 1 from public.question_answer_keys k where k.question_id = q.id)
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'option_missing', 'position', i.position, 'number', v_offset + public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.questions q on q.group_id = i.group_id
    where i.exam_id = p_id and q.status <> 'retired' and q.type = 'mcq'
      and exists (select 1 from public.question_options o where o.question_id = q.id and btrim(o.body) = '' and o.media_id is null)
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'option_image_missing', 'position', i.position, 'number', v_offset + public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id join public.questions q on q.group_id = g.id
    where i.exam_id = p_id and q.status <> 'retired' and q.type = 'mcq' and g.option_kind <> 'text'
      and exists (select 1 from public.question_options o where o.question_id = q.id and o.media_id is null)
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'audio_missing', 'position', i.position) order by i.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id
    where i.exam_id = p_id and g.skill = 'listening' and g.media_id is null
      and (select audio_mode from public.exams where id = p_id) is distinct from 'per_question'
  ), '[]'::jsonb);
  -- A file per question: every question of a listening group needs its audio.
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'question_audio_missing', 'position', i.position, 'number', v_offset + public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id join public.questions q on q.group_id = g.id
    where i.exam_id = p_id and q.status <> 'retired' and g.skill = 'listening' and q.media_id is null
      and (select audio_mode from public.exams where id = p_id) = 'per_question'
  ), '[]'::jsonb);
  -- Groups made from a template: what the template asks of the group must be there before publishing (the step flow only asks it as the author goes on).
  -- What a question carries is the template's entry for its place in the group, else the template's question_content.
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', c.code, 'position', c.position, 'number', v_offset + public.fc_exams_get_question_number(p_id, c.id))
      order by c.code, c.position, c.question_position)
    from (
      select case when x.content = 'text' then 'prompt_missing' else 'question_image_missing' end as code, x.position, x.id, x.question_position
      from (
        select i.position, q.id, q.position as question_position, q.prompt, q.media_id, g.prompt_mode,
          coalesce(tg.question_contents[row_number() over (partition by q.group_id order by q.position)], tg.question_content) as content
        from public.exam_items i join public.question_groups g on g.id = i.group_id
          join public.exam_blueprint_groups tg on tg.id = g.template_group_id join public.questions q on q.group_id = g.id
        where i.exam_id = p_id and q.status <> 'retired'
      ) x
      where (x.content = 'text' and x.prompt_mode = 'shown' and btrim(x.prompt) = '') or (x.content = 'image' and x.media_id is null)
    ) c
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'example_missing', 'position', i.position) order by i.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id join public.exam_blueprint_groups tg on tg.id = g.template_group_id
    where i.exam_id = p_id and tg.has_example and g.example is null
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'passage_missing', 'position', i.position) order by i.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id join public.exam_blueprint_groups tg on tg.id = g.template_group_id
    where i.exam_id = p_id and (tg.has_passage_image and g.media_id is null or tg.has_passage and not tg.has_passage_image and btrim(g.body) = '')
  ), '[]'::jsonb);
  return v_base || jsonb_build_object('ready', jsonb_array_length(v_issues) = 0, 'issues', v_issues);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_exam(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_check_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Check exam
reads: exam_items, questions, question_answer_keys, question_options, question_groups
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_set_answers(p_exam uuid, p_answers jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_numbers jsonb;
  v_answer record;
  v_question public.questions;
  v_count integer := 0;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_lock_exam(p_exam);
  if jsonb_typeof(p_answers) is distinct from 'array' then
    raise exception 'the answers are a list' using errcode = '22023';
  end if;
  if (select count(distinct a ->> 'number') from jsonb_array_elements(p_answers) a) <> jsonb_array_length(p_answers) then
    raise exception 'a question appears twice' using errcode = '22023';
  end if;
  -- {number: question id}, by the numbers the paper prints (TOPIK I reading: 31..70)
  select coalesce(jsonb_object_agg(value::integer + public.fc_exams_get_number_offset(p_exam), key), '{}'::jsonb) into v_numbers
  from jsonb_each_text(public.fc_exams_list_question_numbers(p_exam));
  for v_answer in
    select (a ->> 'number') as number, a -> 'correct' as correct from jsonb_array_elements(p_answers) a
  loop
    if not v_numbers ? coalesce(v_answer.number, '') then
      raise exception 'no question % in this exam', v_answer.number using errcode = '22023';
    end if;
    select * into v_question from public.questions where id = (v_numbers ->> v_answer.number)::uuid;
    if v_question.type <> 'mcq' then
      raise exception 'question % is not multiple choice', v_answer.number using errcode = '23514';
    end if;
    if jsonb_typeof(v_answer.correct) <> 'number' or (v_answer.correct #>> '{}')::numeric % 1 <> 0
      or (v_answer.correct #>> '{}')::numeric not between 1 and (select count(*) from public.question_options where question_id = v_question.id) then
      raise exception 'the answer of question % must be the position of one of its options', v_answer.number using errcode = '23514';
    end if;
    insert into public.question_answer_keys (question_id, correct, explanation)
    values (v_question.id, v_answer.correct, '')
    on conflict (question_id) do update set correct = excluded.correct;
    update public.questions set updated_at = now() where id = v_question.id;
    v_count := v_count + 1;
  end loop;
  perform public.fc_exams_write_exam_audit(p_exam, 'exam.answers_set', 'exam', p_exam);
  return v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_set_answers(p_exam uuid, p_answers jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_set_answers(p_exam uuid, p_answers jsonb) TO authenticated;

comment on function public.fc_exams_set_answers(p_exam uuid, p_answers jsonb) is '
domain: exams
primary_entity: answers
purpose: Set answers
reads: questions, question_options
writes: questions
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_build_snapshot_base(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_blueprint public.exam_blueprints;
  v_format public.exam_formats;
  v_item record;
  v_question record;
  v_groups jsonb := '[]'::jsonb;
  v_questions jsonb;
  v_keys jsonb := '{}'::jsonb;
  v_question_ids uuid[] := '{}';
  v_media_ids uuid[] := '{}';
  v_group_number integer := 0;
  v_question_number integer := 0;
  v_ref text;
begin
  select * into v_exam from public.exams where id = p_id;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  select * into v_blueprint from public.exam_blueprints where id = v_exam.blueprint_id;
  select * into v_format from public.exam_formats where id = v_blueprint.format_id;

  for v_item in
    select i.position, g.id, g.skill, g.kind, g.body, g.media_id, g.audio_start_ms
    from public.exam_items i join public.question_groups g on g.id = i.group_id
    where i.exam_id = p_id
    order by i.position
  loop
    v_group_number := v_group_number + 1;
    v_questions := '[]'::jsonb;
    for v_question in
      select q.id, q.type, q.prompt, q.media_id, q.points, k.correct, k.explanation
      from public.questions q left join public.question_answer_keys k on k.question_id = q.id
      where q.group_id = v_item.id and q.status <> 'retired'
      order by q.position
    loop
      v_question_number := v_question_number + 1;
      v_ref := 'q' || v_question_number;
      v_questions := v_questions || jsonb_build_object(
        'ref', v_ref,
        'type', v_question.type,
        'prompt', v_question.prompt,
        'media', public.fc_exams_get_media_json(v_question.media_id),
        'points', v_question.points,
        'options', coalesce((
          select jsonb_agg(jsonb_build_object('position', o.position, 'body', o.body, 'media', public.fc_exams_get_media_json(o.media_id)) order by o.position)
          from public.question_options o where o.question_id = v_question.id
        ), '[]'::jsonb)
      );
      v_keys := v_keys || jsonb_build_object(v_ref, jsonb_build_object(
        'question_id', v_question.id, 'type', v_question.type, 'correct', v_question.correct,
        'points', v_question.points, 'explanation', coalesce(v_question.explanation, '')
      ));
      v_question_ids := v_question_ids || v_question.id;
      v_media_ids := v_media_ids || v_question.media_id || array(select o.media_id from public.question_options o where o.question_id = v_question.id and o.media_id is not null);
    end loop;
    v_groups := v_groups || (jsonb_build_object(
      'ref', 'g' || v_group_number,
      'position', v_item.position,
      'skill', v_item.skill,
      'kind', v_item.kind,
      'body', v_item.body,
      'media', public.fc_exams_get_media_json(v_item.media_id),
      'questions', v_questions
    ) || case when v_item.audio_start_ms is null then '{}'::jsonb else jsonb_build_object('audio_start_ms', v_item.audio_start_ms) end);
    v_media_ids := v_media_ids || v_item.media_id;
  end loop;

  return jsonb_build_object(
    'snapshot', jsonb_build_object(
      'exam', jsonb_build_object('code', v_exam.code, 'title', v_exam.title, 'audio_mode', v_exam.audio_mode),
      'format', jsonb_build_object('code', v_format.code, 'delivery', v_format.delivery, 'name', v_format.name),
      'blueprint', jsonb_build_object('id', v_blueprint.id, 'version', v_blueprint.version),
      'sections', coalesce((
        select jsonb_agg(jsonb_build_object('skill', s.skill, 'position', s.position, 'question_count', s.question_count,
          'duration_seconds', s.duration_seconds, 'max_score', s.max_score, 'first_number', s.first_number) order by s.position)
        from public.exam_blueprint_sections s where s.blueprint_id = v_blueprint.id
      ), '[]'::jsonb),
      'groups', v_groups
    ),
    'keys', v_keys,
    'question_ids', to_jsonb(v_question_ids),
    'media_ids', to_jsonb(array(select distinct m from unnest(v_media_ids) as m where m is not null order by m))
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_build_snapshot_base(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_build_snapshot_base(p_id uuid) is '
domain: exams
primary_entity: snapshot_base
purpose: Build snapshot base
reads: exams, exam_blueprints, exam_formats, exam_items, question_groups, questions, question_answer_keys, question_options, exam_blueprint_sections
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_index_version(p_version uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  insert into public.exam_version_index (version_id, ref, number, skill, group_ref, type, points, question_id)
  -- The number the paper prints (TOPIK I reading: 31..70).
  select v.id, q.item ->> 'ref', public.fc_exams_get_paper_number(v.snapshot, (row_number() over (order by g.ordinality, q.ordinality))::integer), g.item ->> 'skill', g.item ->> 'ref',
    q.item ->> 'type', (q.item ->> 'points')::integer, (k.keys -> (q.item ->> 'ref') ->> 'question_id')::uuid
  from public.exam_versions v
  join public.exam_version_keys k on k.version_id = v.id
  cross join lateral jsonb_array_elements(v.snapshot -> 'groups') with ordinality as g(item, ordinality)
  cross join lateral jsonb_array_elements(g.item -> 'questions') with ordinality as q(item, ordinality)
  where v.id = p_version
$$;

REVOKE ALL ON FUNCTION public.fc_exams_index_version(p_version uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_index_version(p_version uuid) is '
domain: exams
primary_entity: version
purpose: Index version
reads: exam_versions, exam_version_keys
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_scope_groups(p_snapshot jsonb, p_skill text) RETURNS jsonb
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  with numbered as (
    select g.ordinality as group_order, g.item as grp, q.ordinality as question_order, q.item as question,
      public.fc_exams_get_paper_number(p_snapshot, (row_number() over (order by g.ordinality, q.ordinality))::integer) as number
    from jsonb_array_elements(p_snapshot -> 'groups') with ordinality as g(item, ordinality)
    cross join lateral jsonb_array_elements(g.item -> 'questions') with ordinality as q(item, ordinality)
  )
  select coalesce(jsonb_agg(x.body order by x.group_order), '[]'::jsonb)
  from (
    select n.group_order,
      (n.grp - 'questions' - 'position') || jsonb_build_object('questions', jsonb_agg(n.question || jsonb_build_object('number', n.number) order by n.question_order)) as body
    from numbered n
    where p_skill is null or n.grp ->> 'skill' = p_skill
    group by n.group_order, n.grp
  ) x
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_scope_groups(p_snapshot jsonb, p_skill text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_list_scope_groups(p_snapshot jsonb, p_skill text) is '
domain: exams
primary_entity: scope_groups
purpose: List scope groups
reads: none
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_get_exam_report(p_exam uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'version_id', v.id, 'version', v.version, 'unpublished_at', v.unpublished_at,
      -- The paper's number of q1 (TOPIK I reading: 31): the screen numbers the refs from it.
      'first_number', public.fc_exams_get_paper_number(v.snapshot, 1),
      'attempts', a.attempts, 'finished', a.finished, 'mock_finished', a.mock_finished, 'practice_finished', a.practice_finished,
      'average_score', a.average_score, 'best_score', a.best_score,
      'questions', coalesce((
        select jsonb_object_agg(d.ref, jsonb_build_object('answered', d.answered, 'correct', d.correct))
        from (
          select e ->> 'ref' as ref,
            count(*) filter (where (e ->> 'answered')::boolean) as answered,
            count(*) filter (where (e ->> 'correct')::boolean) as correct
          from public.exam_attempts t
          join public.exam_results r on r.attempt_id = t.id
          cross join lateral jsonb_array_elements(r.detail) e
          where t.version_id = v.id and not t.trial
          group by e ->> 'ref'
        ) d
      ), '{}'::jsonb)
    ) order by v.version desc)
    from public.exam_versions v
    cross join lateral (
      select count(t.id) as attempts,
        count(r.attempt_id) as finished,
        count(r.attempt_id) filter (where t.mode = 'mock') as mock_finished,
        count(r.attempt_id) filter (where t.mode = 'practice') as practice_finished,
        round(avg(r.total_score) filter (where t.mode = 'mock' and t.skill is null), 1) as average_score,
        max(r.total_score) filter (where t.mode = 'mock' and t.skill is null) as best_score
      from public.exam_attempts t
      left join public.exam_results r on r.attempt_id = t.id
      where t.version_id = v.id and not t.trial
    ) a
    where v.exam_id = p_exam and not v.trial
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_exam_report(p_exam uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_exam_report(p_exam uuid) TO authenticated;

comment on function public.fc_exams_get_exam_report(p_exam uuid) is '
domain: exams
primary_entity: exam_report
purpose: Get exam report
reads: exam_attempts, exam_results, exam_versions
writes: none
access: authenticated
sync_impact: none
';
