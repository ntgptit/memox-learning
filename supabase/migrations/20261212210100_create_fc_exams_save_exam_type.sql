-- Admin adds or edits an exam type; the code is fixed (TPK-BPR-05, P4 design §6.1). Rollback: drop function public.fc_exams_save_exam_type(uuid, text, text, integer, boolean).

CREATE OR REPLACE FUNCTION public.fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.exam_types;
  v_name text := btrim(coalesce(p_name, ''));
  v_active boolean := coalesce(p_active, false);
  v_id uuid;
begin
  perform public.fc_accounts_assert_admin_role();
  if char_length(v_name) not between 1 and 80 or p_sort_order is null or p_sort_order < 1 then
    raise exception 'an exam type needs a name of 1 to 80 characters and an order above 0' using errcode = '22023';
  end if;

  if p_id is null then
    if p_code is null or p_code !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_code) > 32 then
      raise exception 'an exam type code is lowercase letters and digits joined by single hyphens, at most 32' using errcode = '22023';
    end if;
    if exists (select 1 from public.exam_types where code = p_code) then
      raise exception 'an exam type with this code exists' using errcode = '23505';
    end if;
    insert into public.exam_types (code, name, sort_order, active) values (p_code, v_name, p_sort_order, v_active) returning id into v_id;
    perform public.fc_admin_write_audit('exam.type_created', 'exam_type', v_id::text, null,
      jsonb_build_object('code', p_code, 'name', v_name, 'sort_order', p_sort_order, 'active', v_active));
    return v_id;
  end if;

  select * into v_old from public.exam_types where id = p_id for update;
  if not found then
    raise exception 'unknown exam type' using errcode = '22023';
  end if;
  -- The code is what migrations and exam codes find a type by, so it never changes.
  if p_code is not null and p_code <> v_old.code then
    raise exception 'the code of an exam type is fixed' using errcode = '23514';
  end if;
  if (v_old.name, v_old.sort_order, v_old.active) = (v_name, p_sort_order, v_active) then
    return p_id;
  end if;
  update public.exam_types set name = v_name, sort_order = p_sort_order, active = v_active where id = p_id;
  perform public.fc_admin_write_audit('exam.type_updated', 'exam_type', p_id::text,
    jsonb_build_object('code', v_old.code, 'name', v_old.name, 'sort_order', v_old.sort_order, 'active', v_old.active),
    jsonb_build_object('code', v_old.code, 'name', v_name, 'sort_order', p_sort_order, 'active', v_active));
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) TO authenticated;

comment on function public.fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) is '
domain: exams
primary_entity: exam_type
purpose: Admin adds an exam type or changes its name, order and use; the code is fixed once made (TPK-BPR-05)
reads: exam_types
writes: exam_types, admin_audit_logs
access: authenticated
sync_impact: none
';
