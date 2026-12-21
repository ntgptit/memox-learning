CREATE OR REPLACE FUNCTION public.fc_exams_generate_exam_code(p_blueprint_id uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_base text;
  v_code text;
  v_try integer := 0;
begin
  select lower(f.code || '-' || f.delivery || '-' || s.skill) into v_base
  from public.exam_blueprints b
  join public.exam_formats f on f.id = b.format_id
  join public.exam_blueprint_sections s on s.blueprint_id = b.id
  where b.id = p_blueprint_id
  order by s.position
  limit 1;
  if v_base is null then
    raise exception 'unknown frame' using errcode = '23503';
  end if;
  -- The base is cut so that base, a hyphen and six characters stay within the 40 of exams.code.
  v_base := regexp_replace(left(v_base, 33), '-+$', '');
  loop
    v_try := v_try + 1;
    v_code := v_base || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
    exit when not exists (select 1 from public.exams where code = v_code);
    if v_try >= 10 then
      raise exception 'could not generate a free exam code' using errcode = '23505';
    end if;
  end loop;
  return v_code;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_generate_exam_code(p_blueprint_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_generate_exam_code(p_blueprint_id uuid) is '
domain: exams
primary_entity: exam
purpose: Generate a free exam code from the frame
reads: exam_blueprints, exam_formats, exam_blueprint_sections, exams
writes: none
access: internal
sync_impact: none
';
