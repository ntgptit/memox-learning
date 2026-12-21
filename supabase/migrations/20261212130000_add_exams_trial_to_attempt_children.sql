-- The trial flag of an exam attempt, carried by its answers and its result (review CODE-002,
-- docs/process/m24-cross-review/findings/code-002.md; offline-sync.md: a trial attempt never reaches a device).
-- The user_exams stream filtered trial = false on exam_attempts only, so the answers and the result of a staff trial still
-- reached the learner site of the same account, and its exam figures (TPK-TRY-03). A stream cannot filter a child row by its
-- parent without one bucket per attempt, so each child row carries the flag itself, copied from the attempt by the trigger that
-- already copies user_id.
--
-- Order: apply this migration first, deploy powersync/sync-config.yaml after it. Until the config is deployed nothing changes
-- for a device (the old config never reads the new column). The other order loses nothing either: the two child queries keep a
-- row whose trial reads as NULL, which is how a missing column reads, so they filter nothing until the column exists (checked
-- with the sync rules evaluator of PowerSync, not on the hosted service).
--
-- However the file is applied (statement by statement, in one transaction, or as one query) the result is the same. Each step
-- that takes a strong lock is one do block, so it is atomic, touches one of the two tables, and sets its own lock_timeout:
-- set_config(..., true) works inside the statement where a top-level SET LOCAL does nothing outside a transaction block. A step
-- that cannot get its lock within 5 s fails instead of queueing every exam query behind it; applied statement by statement the
-- steps before it stay in place, and running the file again finishes the work.
--
-- Apply it with a tool that stops at the first error, or in one transaction: psql needs -v ON_ERROR_STOP=1 or -1; a call that
-- sends the whole file as one query has PostgreSQL drop the rest after an error. A tool that runs on after a failed step can
-- leave one table without its column while the new row-owner function is already in place: writing to that table then fails
-- with 42703 (record "new" has no field "trial") until the file is run again, which finishes the work. After applying, check
-- first that both columns exist.
--
-- Safe to re-run: the columns are added only when missing, the fills touch only rows that differ from their attempt, the
-- functions and the trigger are replaced in place, and exam_results_frozen is switched off only when a result needs the fill.
--
-- Locks (both tables hold rows of real users); in one transaction every lock is kept until the commit:
--   steps 1, 2  add column: ACCESS EXCLUSIVE on the table; no rewrite and no scan (a constant default is stored in the catalogue)
--   step 4      SHARE ROW EXCLUSIVE on exam_attempt_answers: waits for the writes in flight, then the trigger and the fill
--   step 5      SHARE ROW EXCLUSIVE on exam_results: waits for the writes in flight, then the fill with exam_results_frozen off;
--               no other session can write a result meanwhile, and a failure puts the trigger back
-- The two fills take their table lock before they look: a row written by the old function in a transaction still open when the
-- function is replaced is then committed and visible, so it is filled too.
-- Left as a risk: in one transaction ACCESS EXCLUSIVE on the answers is held while the results are locked, so a session that
-- holds one table and asks for the other can deadlock with the file (one of the two is cancelled). Apply while nobody takes or
-- submits an exam.
--
-- Rollback plan (one transaction that first locks both tables in ACCESS EXCLUSIVE mode; the deployed sync config may stay, its
-- child filters accept the missing column): put exam_attempt_answers_owner back to "update of attempt_id, user_id", put both
-- functions back to their bodies before this file, then drop the two columns. Trial answers and results then reach the device
-- again, as before this file. The full script is in docs/defects/2026-12-12-m24-review-trial-children-synced.yaml and is run by
-- supabase/tests/sql/exam-offline-sync.test.sql.

-- 1. The flag on the answers.
do $$
begin
  perform set_config('lock_timeout', '5s', true);
  alter table public.exam_attempt_answers add column if not exists trial boolean not null default false;
  comment on column public.exam_attempt_answers.trial is
    'Copy of exam_attempts.trial, set by the exam_attempt_answers_owner trigger: lets the user_exams sync stream keep a staff trial off the device. Never written by a client.';
end;
$$;

-- 2. The flag on the results.
do $$
begin
  perform set_config('lock_timeout', '5s', true);
  alter table public.exam_results add column if not exists trial boolean not null default false;
  comment on column public.exam_results.trial is
    'Copy of exam_attempts.trial, set by the exam_results_owner trigger when the result is stored: lets the user_exams sync stream keep a staff trial off the device. Never written by a client.';
end;
$$;

-- 3. The two trigger functions (no table lock).
CREATE OR REPLACE FUNCTION private.fc_exams_guard_row_owner_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  select a.user_id, a.trial into new.user_id, new.trial from public.exam_attempts a where a.id = new.attempt_id;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_guard_row_owner_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_guard_row_owner_trigger() is '
domain: exams
primary_entity: row_owner
purpose: Trigger: an answer or a result takes its owner and its trial flag from its attempt, whatever is written
reads: exam_attempts
writes: none
access: trigger
sync_impact: user_exams
';

-- The children copy the flag when they are written, and a graded result never changes: an attempt therefore keeps the flag it
-- was created with. No routine changes it today (fc_exams_start_trial sets it on insert).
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

-- 4. The answers: the same trigger, now also fired by a write to trial (an answer cannot be given another flag than its
-- attempt's), then the rows written before this file take the flag of their attempt. Only trial attempts have rows to change.
-- exam_results_owner (before insert) calls the same function and needs no change: exam_results_frozen refuses every update.
do $$
begin
  perform set_config('lock_timeout', '5s', true);
  lock table public.exam_attempt_answers in share row exclusive mode;
  create or replace trigger exam_attempt_answers_owner before insert or update of attempt_id, user_id, trial on public.exam_attempt_answers
    for each row execute function private.fc_exams_guard_row_owner_trigger();
  update public.exam_attempt_answers c set trial = true
  from public.exam_attempts a
  where a.id = c.attempt_id and a.trial and not c.trial;
end;
$$;

-- 5. The results. exam_results_frozen (before update) raises 23514 on every update, this one included. It is switched off for
-- the fill and back on inside this one statement, under the table lock taken first. Rejected: a bypass inside the trigger
-- function (a standing way around the freeze), session_replication_role = replica (switches off every trigger and foreign key
-- check of the session, and needs a privilege the migration role may lack), delete and insert of the rows (reads as a deletion
-- to PowerSync).
do $$
begin
  perform set_config('lock_timeout', '5s', true);
  lock table public.exam_results in share row exclusive mode;
  if exists (select 1 from public.exam_results r join public.exam_attempts a on a.id = r.attempt_id where a.trial and not r.trial) then
    alter table public.exam_results disable trigger exam_results_frozen;
    update public.exam_results r set trial = true
    from public.exam_attempts a
    where a.id = r.attempt_id and a.trial and not r.trial;
    alter table public.exam_results enable trigger exam_results_frozen;
  end if;
end;
$$;
