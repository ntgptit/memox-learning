-- One account takes an exam on one device at a time (TPK-CLI-60; migrations 20261222090100 and 20261222090200), run by scripts/test-db.sh.
--   ...a3 learner  ...a4 another learner

begin;

create schema t;
grant usage on schema t to public;
create function t.expect_error(stmt text, state text) returns void language plpgsql as $$
declare got text;
begin
  begin
    execute stmt;
  exception when others then
    got := sqlstate;
  end;
  if got is distinct from state then
    raise exception 'expected SQLSTATE % but got % for: %', state, coalesce(got, 'success'), stmt;
  end if;
end;
$$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000a4', 'other@example.test');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);

-- 1. The first device holds the exam; another one is refused until the first leaves.
do $$
declare
  a constant uuid := '10000000-0000-4000-8000-000000000001';
  b constant uuid := '10000000-0000-4000-8000-000000000002';
begin
  assert public.fc_exams_claim_device_lease('phone', a), 'the first device takes the lease';
  assert public.fc_exams_claim_device_lease('phone', a), 'and keeps it with each heartbeat';
  assert not public.fc_exams_claim_device_lease('laptop', a), 'another device is refused for the same attempt';
  assert not public.fc_exams_claim_device_lease('laptop', b), 'and for any other attempt of the account';
  perform public.fc_exams_release_device_lease('laptop', a);
  assert not public.fc_exams_claim_device_lease('laptop', a), 'a refused device cannot free the lease of the holder';

  assert public.fc_exams_claim_device_lease('phone', b), 'the holder may move to another attempt';
  perform public.fc_exams_release_device_lease('phone', a);
  assert not public.fc_exams_claim_device_lease('laptop', b), 'leaving the older attempt does not free the newer one';
  perform public.fc_exams_release_device_lease('phone', b);
  assert public.fc_exams_claim_device_lease('laptop', b), 'the lease is free once the holder leaves';

  perform t.expect_error($q$select public.fc_exams_claim_device_lease('', '10000000-0000-4000-8000-000000000001')$q$, '22023');
  perform t.expect_error($q$select public.fc_exams_claim_device_lease(repeat('x', 65), '10000000-0000-4000-8000-000000000001')$q$, '22023');
  perform t.expect_error($q$select public.fc_exams_claim_device_lease('phone', null)$q$, '22023');
  perform t.expect_error('select * from public.exam_device_leases', '42501');
end $$;

-- 2. A device that went silent loses the lease; one learner never blocks another.
reset role;
update public.exam_device_leases set leased_until = now() - interval '1 second' where user_id = '00000000-0000-4000-8000-0000000000a3';
set local role authenticated;
do $$ begin
  assert public.fc_exams_claim_device_lease('phone', '10000000-0000-4000-8000-000000000001'), 'an expired lease is taken over';
  assert not public.fc_exams_claim_device_lease('laptop', '10000000-0000-4000-8000-000000000001'), 'and the late device is refused';
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
  assert public.fc_exams_claim_device_lease('laptop', '10000000-0000-4000-8000-000000000001'), 'another learner has a lease of their own';
  perform set_config('request.jwt.claim.sub', '', true);
  perform t.expect_error($q$select public.fc_exams_claim_device_lease('phone', '10000000-0000-4000-8000-000000000001')$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_release_device_lease('phone', '10000000-0000-4000-8000-000000000001')$q$, '42501');
end $$;

reset role;
do $$ begin
  assert (select count(*) from public.exam_device_leases) = 2, 'one row per learner';
  assert (select leased_until > now() + interval '60 seconds' and leased_until <= now() + interval '91 seconds' from public.exam_device_leases where user_id = '00000000-0000-4000-8000-0000000000a3'), 'a lease lasts 90 seconds';
end $$;

rollback;
