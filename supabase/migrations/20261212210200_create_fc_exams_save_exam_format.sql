-- Admin adds or edits an exam format; type, level and delivery are fixed (TPK-BPR-05, P4 design §6.1). Rollback: drop function public.fc_exams_save_exam_format(uuid, uuid, text, text, text, text, boolean).

CREATE OR REPLACE FUNCTION public.fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.exam_formats;
  v_type public.exam_types;
  v_name text := btrim(coalesce(p_name, ''));
  v_level_name text := nullif(btrim(coalesce(p_level_name, '')), '');
  v_active boolean := coalesce(p_active, false);
  v_code text;
  v_id uuid;
begin
  perform public.fc_accounts_assert_admin_role();
  if char_length(v_name) not between 1 and 80 then
    raise exception 'an exam format needs a name of 1 to 80 characters' using errcode = '22023';
  end if;

  if p_id is null then
    select * into v_type from public.exam_types where id = p_type_id;
    if not found then
      raise exception 'unknown exam type' using errcode = '23503';
    end if;
    if (p_level_code is null) <> (v_level_name is null)
      or (p_level_code is not null and (p_level_code !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_level_code) > 16 or char_length(v_level_name) > 40)) then
      raise exception 'a level has both a code (lowercase, at most 16) and a name (at most 40), or neither' using errcode = '22023';
    end if;
    if p_delivery is null or p_delivery not in ('pbt', 'ibt') then
      raise exception 'the delivery is pbt (paper) or ibt (computer)' using errcode = '22023';
    end if;
    v_code := v_type.code || coalesce('-' || p_level_code, '');
    if char_length(v_code) > 32 then
      raise exception 'the format code made from the type and the level is longer than 32' using errcode = '22023';
    end if;
    if exists (select 1 from public.exam_formats where code = v_code and delivery = p_delivery)
      or exists (select 1 from public.exam_formats where type_id = p_type_id and coalesce(level_code, '') = coalesce(p_level_code, '') and delivery = p_delivery) then
      raise exception 'this exam, level and delivery has a format' using errcode = '23505';
    end if;
    insert into public.exam_formats (code, delivery, name, active, type_id, level_code, level_name)
    values (v_code, p_delivery, v_name, v_active, p_type_id, p_level_code, v_level_name)
    returning id into v_id;
    perform public.fc_admin_write_audit('exam.format_created', 'exam_format', v_id::text, null,
      jsonb_build_object('code', v_code, 'delivery', p_delivery, 'name', v_name, 'level_name', v_level_name, 'active', v_active));
    return v_id;
  end if;

  select * into v_old from public.exam_formats where id = p_id for update;
  if not found then
    raise exception 'unknown exam format' using errcode = '22023';
  end if;
  -- The type, level and delivery make the code that migrations and exam codes find a format by: they never change.
  if (p_type_id is not null and p_type_id is distinct from v_old.type_id)
    or (p_level_code is not null and p_level_code is distinct from v_old.level_code)
    or (p_delivery is not null and p_delivery <> v_old.delivery) then
    raise exception 'the exam type, level and delivery of a format are fixed' using errcode = '23514';
  end if;
  if (v_old.level_code is null) <> (v_level_name is null) or char_length(v_level_name) > 40 then
    raise exception 'a format with a level keeps a level name of 1 to 40 characters; one without has none' using errcode = '22023';
  end if;
  if (v_old.name, v_old.level_name, v_old.active) is not distinct from (v_name, v_level_name, v_active) then
    return p_id;
  end if;
  update public.exam_formats set name = v_name, level_name = v_level_name, active = v_active where id = p_id;
  perform public.fc_admin_write_audit('exam.format_updated', 'exam_format', p_id::text,
    jsonb_build_object('code', v_old.code, 'delivery', v_old.delivery, 'name', v_old.name, 'level_name', v_old.level_name, 'active', v_old.active),
    jsonb_build_object('code', v_old.code, 'delivery', v_old.delivery, 'name', v_name, 'level_name', v_level_name, 'active', v_active));
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) TO authenticated;

comment on function public.fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) is '
domain: exams
primary_entity: exam_format
purpose: Admin adds an exam format (code made from the type and level) or changes its name, level name and use; type, level and delivery are fixed (TPK-BPR-05)
reads: exam_types, exam_formats
writes: exam_formats, admin_audit_logs
access: authenticated
sync_impact: exam_formats rows of the global_exam_catalogue stream
';
