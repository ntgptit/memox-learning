-- Minimal stand-in for what Supabase provides (roles, auth schema), so the migrations run on plain PostgreSQL in scripts/test-db.sh.
-- Roles belong to the cluster, not the database: create them once.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
  -- Stand-in for the PowerSync replication role (powersync_<id> on the real project): migrations that grant it SELECT run against it,
  -- and powersync-grants.test.sql checks it can read every table of the publication.
  if not exists (select 1 from pg_roles where rolname = 'powersync_test') then create role powersync_test nologin replication; end if;
end $$;
create schema auth; create schema extensions;
create table auth.users (
  id uuid primary key, email text, raw_app_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), last_sign_in_at timestamptz,
  email_confirmed_at timestamptz default now(), banned_until timestamptz
);
create table auth.identities (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null, provider_id text not null, identity_data jsonb not null default '{}'::jsonb
);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
grant usage on schema auth, extensions, public to anon, authenticated, service_role;

-- Storage: the two tables and the bucket columns the media migration and its policies use.
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean not null default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text, owner uuid, metadata jsonb);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated;

-- Realtime: the table the policies are written on, realtime.topic() and realtime.send() (which Supabase has). send() here stores the message in
-- realtime.messages so a test can read what would be broadcast; set stub.realtime_fail to 'on' to make it raise (the project is down).
create schema realtime;
create table realtime.messages (
  id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
  payload jsonb, event text, private boolean not null default true, inserted_at timestamptz not null default clock_timestamp()
);
alter table realtime.messages enable row level security;
grant usage on schema realtime to anon, authenticated, service_role;
grant select, insert on realtime.messages to authenticated;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as $$
begin
  if current_setting('stub.realtime_fail', true) = 'on' then
    raise exception 'realtime is down' using errcode = 'XX000';
  end if;
  insert into realtime.messages (topic, payload, event, private) values (topic, payload, event, private);
end;
$$;
