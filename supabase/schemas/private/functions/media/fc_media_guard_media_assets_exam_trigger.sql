CREATE OR REPLACE FUNCTION private.fc_media_guard_media_assets_exam_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if old.status = 'published' and (tg_op = 'DELETE' or new.status <> 'published') and public.fc_exams_check_media_in_use(old.id) then
    raise exception 'a published exam, or an attempt learners review, uses this file' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_media_guard_media_assets_exam_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_media_guard_media_assets_exam_trigger() is '
domain: media
primary_entity: media_assets_exam
purpose: Trigger: guard media assets exam
reads: none
writes: none
access: trigger
sync_impact: none
';
