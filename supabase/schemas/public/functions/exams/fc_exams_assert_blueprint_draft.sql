CREATE OR REPLACE FUNCTION public.fc_exams_assert_blueprint_draft(p_id uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text;
begin
  select status into v_status from public.exam_blueprints where id = p_id;
  if not found then
    raise exception 'unknown blueprint' using errcode = '22023';
  end if;
  if v_status <> 'draft' then
    raise exception 'only a draft blueprint can be edited; make a new version' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_blueprint_draft(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_blueprint_draft(p_id uuid) is '
domain: exams
primary_entity: blueprint_draft
purpose: Assert blueprint draft
reads: exam_blueprints
writes: none
access: internal
sync_impact: none
';
