CREATE OR REPLACE FUNCTION private.fc_exams_guard_attempts_trial_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if tg_op = 'UPDATE' and new.trial is distinct from old.trial then
    raise exception 'an attempt keeps the trial flag it was created with' using errcode = '23514';
  end if;
  if not new.trial and exists (select 1 from public.exam_versions v where v.id = new.version_id and v.trial) then
    raise exception 'an attempt on a trial version is a trial' using errcode = '23514';
  end if;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_guard_attempts_trial_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_guard_attempts_trial_trigger() is '
domain: exams
primary_entity: attempts_trial
purpose: Trigger: an attempt on a trial version is a trial, and an attempt keeps the trial flag it was created with
reads: exam_versions
writes: none
access: trigger
sync_impact: none
';
