-- Snapshot v4 of New Learning (study-progress-test-scenarios §2, migration 20261121010000): v3 + `learned`.
-- The shared case list runs through scripts/session-state-parity-sql.mjs; this file checks the rules in words and the
-- dispatcher: v3 and v4 are both accepted, the shape of each version is not accepted under the other one.

begin;

do $$
declare
  c1 constant text := '33333333-3333-4333-8333-333333333331';
  c2 constant text := '33333333-3333-4333-8333-333333333332';
  base jsonb;
begin
  base := jsonb_build_object(
    'deckId', '11111111-1111-4111-8111-111111111111', 'languagePair', null,
    'queue', jsonb_build_array(c1, c2), 'steps', jsonb_build_array('review', 'fill'),
    'currentStep', 'review', 'position', 0, 'replayQueue', '[]'::jsonb, 'replaying', false, 'pending', null,
    'results', '{}'::jsonb);

  -- v3 row stays valid as v3, and is not a v4 row (no `learned`).
  assert public.fc_study_validate_study_session_state('new_learning', 3, base), 'v3 snapshot is valid';
  assert not public.fc_study_validate_study_session_state('new_learning', 4, base), 'v4 needs learned';

  -- v4: empty learned before the last game.
  assert public.fc_study_validate_study_session_state('new_learning', 4, base || '{"learned": []}'), 'v4 with empty learned';
  assert not public.fc_study_validate_study_session_state('new_learning', 4, base || jsonb_build_object('learned', jsonb_build_array(c1))),
    'learned must be empty before the last game';

  -- At the last game: members of the queue, no duplicates.
  base := base || '{"currentStep": "fill", "position": 1}';
  assert public.fc_study_validate_study_session_state('new_learning', 4, base || jsonb_build_object('learned', jsonb_build_array(c1))), 'one learned card';
  assert public.fc_study_validate_study_session_state('new_learning', 4, base || jsonb_build_object('learned', jsonb_build_array(c1, c2))), 'all learned';
  assert not public.fc_study_validate_study_session_state('new_learning', 4, base || jsonb_build_object('learned', jsonb_build_array(c1, c1))), 'duplicate';
  assert not public.fc_study_validate_study_session_state('new_learning', 4,
    base || jsonb_build_object('learned', jsonb_build_array('33333333-3333-4333-8333-333333333399'))), 'not in the queue';
  assert not public.fc_study_validate_study_session_state('new_learning', 4, base || '{"learned": ["x"]}'), 'not a uuid';
  assert not public.fc_study_validate_study_session_state('new_learning', 5, base || '{"learned": []}'), 'version 5 is unknown';
end $$;

rollback;
select 'study-session-state-v4: ok' as result;
