-- One account takes an exam on one device at a time (TPK-CLI-60): the device that currently holds the account's exam.
-- Rollback plan: drop the routines of 20261222090200, then drop table public.exam_device_leases (no other table refers to it).

create table public.exam_device_leases (
  user_id uuid not null,
  device_id text not null,
  attempt_id uuid not null,
  leased_until timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exam_device_leases_pkey primary key (user_id),
  constraint exam_device_leases_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade,
  constraint exam_device_leases_device_id_length_check check (char_length(device_id) between 1 and 64)
);

alter table public.exam_device_leases enable row level security;
revoke all on table public.exam_device_leases from public, anon, authenticated;

comment on table public.exam_device_leases is 'One row per learner: the device their exam is open on. Written only by fc_exams_claim_device_lease and fc_exams_release_device_lease (security definer); not synced to devices.';
comment on column public.exam_device_leases.device_id is 'Random id the app keeps on the device; it says nothing about the device or the person.';
comment on column public.exam_device_leases.attempt_id is 'Attempt open on that device. No foreign key: an attempt started offline reaches the server later.';
comment on column public.exam_device_leases.leased_until is 'The device holds the exam until then; each heartbeat moves it. After it, another device may take over.';
