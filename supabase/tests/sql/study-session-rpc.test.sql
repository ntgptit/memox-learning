begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'session-a@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'session-b@example.test');

do $$
declare
  sid constant uuid := '11111111-1111-4111-8111-111111111112';
  uid constant text := '00000000-0000-4000-8000-0000000000a1';
  base jsonb := '{"deckId":"11111111-1111-4111-8111-111111111111","languagePair":null,"queue":["33333333-3333-4333-8333-333333333331","33333333-3333-4333-8333-333333333332"],"steps":["review","fill"],"currentStep":"review","position":0,"replayQueue":[],"replaying":false,"pending":null,"results":{},"learned":[]}'::jsonb;
  updated jsonb;
  got text;
begin
  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform public.fc_study_save_study_session(sid, 'new_learning', 'active', 4, base, 1);
    raise exception 'expected authentication error';
  exception when sqlstate '42501' then null; end;

  perform set_config('request.jwt.claim.sub', uid, true);
  updated := base || '{"position":1}'::jsonb;
  assert public.fc_study_save_study_session(sid, 'new_learning', 'active', 4, base, 1) = 'applied';
  assert (select revision = 1 and state = base and status = 'active' from public.study_sessions where id = sid);
  assert public.fc_study_save_study_session(sid, 'new_learning', 'active', 4, updated, 2) = 'applied';
  assert (select revision = 2 and state = updated from public.study_sessions where id = sid);
  assert public.fc_study_save_study_session(sid, 'new_learning', 'active', 4, base, 2) = 'stale';
  assert public.fc_study_save_study_session(sid, 'new_learning', 'active', 4, base, 1) = 'stale';
  assert (select revision = 2 and state = updated from public.study_sessions where id = sid);
  assert public.fc_study_save_study_session(sid, 'new_learning', 'completed', 4, updated, 3) = 'applied';
  assert (select status = 'completed' and completed_at is not null and revision = 3 from public.study_sessions where id = sid);
  assert public.fc_study_save_study_session(sid, 'new_learning', 'active', 4, base, 4) = 'completed';
  assert (select status = 'completed' and revision = 3 and state = updated from public.study_sessions where id = sid);

  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
  begin
    perform public.fc_study_save_study_session(sid, 'new_learning', 'active', 4, base, 4);
    raise exception 'expected ownership error';
  exception when sqlstate '42501' then null; end;
  perform set_config('request.jwt.claim.sub', uid, true);
  for got in select unnest(array['state', 'revision', 'status']) loop
    begin
      perform public.fc_study_save_study_session(gen_random_uuid(), 'new_learning',
        case when got = 'status' then 'invalid' else 'active' end, 4,
        case when got = 'state' then '{}'::jsonb else base end,
        case when got = 'revision' then 0 else 1 end);
      raise exception 'expected invalid input error for %', got;
    exception when sqlstate '22023' then null; end;
  end loop;
end $$;

rollback;
select 'study-session-rpc: ok' as result;
