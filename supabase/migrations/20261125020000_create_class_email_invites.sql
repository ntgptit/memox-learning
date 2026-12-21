-- WBS-EDU-BE-027 (docs/product/features/edu-platform.md E14, E20, E37, section 5.4, AC-14, AC-26): the database side of inviting a student to a class by e-mail.
--   * invite_quota: the daily count per teacher; the limits are app_settings (per teacher 50 a day, the whole system 2000 a day, the same address once per 24 hours
--     in a class), so an admin changes them without a deploy. The taking is one statement (insert ... on conflict do update ... where sent < limit), so two requests
--     at the last place cannot both pass; the system total is summed under an advisory lock.
--   * Service-role only (the class-invite Edge Function): find_invitee_by_email, take_invite_quota, release_invite_quota, create_email_invite.
--   * Signed-in person: list_my_class_invites (also hands them the invites sent to their confirmed address before they signed up) and accept_class_invite.
--   * check_class_teacher_of(p_user, p_class): the teacher check for a verified user the service role acts for; check_class_teacher now calls it.
-- Rollback: drop the routines created here, restore the body of fc_classes_check_class_teacher (20261125010000 / 20261120102000), drop invite_quota and delete the three settings.

CREATE TABLE public.invite_quota (
    user_id uuid NOT NULL,
    day date NOT NULL,
    sent integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT invite_quota_pkey PRIMARY KEY (user_id, day),
    CONSTRAINT invite_quota_sent_check CHECK ((sent >= 0)),
    CONSTRAINT invite_quota_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX invite_quota_day_idx ON public.invite_quota USING btree (day);

ALTER TABLE public.invite_quota ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.invite_quota FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.invite_quota TO service_role;

INSERT INTO public.app_settings (key, value_type, value, default_value, description, is_public) VALUES
  ('limits.class_invites_per_teacher_day', 'number', '50', '50', 'E-mail invitations to a class one teacher may send a day, over every class and organization.', false),
  ('limits.class_invites_system_day', 'number', '2000', '2000', 'E-mail invitations to a class the whole system sends a day.', false),
  ('limits.class_invite_resend_hours', 'number', '24', '24', 'Hours before the same address is invited to the same class again.', false);

CREATE OR REPLACE FUNCTION public.fc_classes_hash_invite_email(p_email text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select encode(sha256(convert_to('class-invite-email:' || lower(btrim(coalesce(p_email, ''))), 'UTF8')), 'hex')
$$;

REVOKE ALL ON FUNCTION public.fc_classes_hash_invite_email(p_email text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_hash_invite_email(p_email text) is '
domain: classes
primary_entity: invite_email_hash
purpose: Hash an e-mail so a pending invite never stores the address (E14)
reads: none
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_get_invite_limit(p_key text, p_default integer) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select (s.value #>> '{}')::integer from public.app_settings s where s.key = p_key), p_default)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_invite_limit(p_key text, p_default integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_invite_limit(p_key text, p_default integer) is '
domain: classes
primary_entity: invite_limit
purpose: Read an e-mail invite limit from app_settings, so an admin changes it without a deploy (E37)
reads: app_settings
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_check_class_teacher_of(p_user uuid, p_class uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class
      and (
        -- A personal class: its owner, or a teacher member who has not left.
        (c.owner_org_id is null and (
          c.owner_user_id = p_user
          or exists (select 1 from public.class_members m where m.class_id = c.id and m.user_id = p_user and m.role = 'teacher' and m.left_at is null)))
        -- An organisation's class: its owner, or a teacher member who is an active member of the organisation.
        or (c.owner_org_id is not null and (
          exists (select 1 from public.org_members o where o.org_id = c.owner_org_id and o.user_id = p_user and o.role = 'owner')
          or (exists (select 1 from public.class_members m where m.class_id = c.id and m.user_id = p_user and m.role = 'teacher' and m.left_at is null)
              and exists (select 1 from public.org_members o where o.org_id = c.owner_org_id and o.user_id = p_user and o.status = 'active'))))
      )
  )
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_class_teacher_of(p_user uuid, p_class uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_check_class_teacher_of(p_user uuid, p_class uuid) is '
domain: classes
primary_entity: class_teacher
purpose: Check that a given user teaches a class, for service-role callers that act for a verified user (EDU-ROLE-05)
reads: classes, class_members, org_members
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_check_class_teacher(p_class uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.fc_classes_check_class_teacher_of((select auth.uid()), p_class)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_class_teacher(p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_check_class_teacher(p_class uuid) TO authenticated;

comment on function public.fc_classes_check_class_teacher(p_class uuid) is '
domain: classes
primary_entity: class_teacher
purpose: Check class teacher
reads: classes, class_members, org_members
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_assert_invite_class(p_actor uuid, p_class uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_class public.classes;
begin
  select * into v_class from public.classes c where c.id = p_class;
  if not found or not public.fc_classes_check_class_teacher_of(p_actor, p_class) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  if v_class.archived_at is not null then
    raise exception 'the class is archived' using errcode = '23514';
  end if;
  if v_class.owner_org_id is not null then
    perform public.fc_organizations_assert_org_active(v_class.owner_org_id);
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_assert_invite_class(p_actor uuid, p_class uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_assert_invite_class(p_actor uuid, p_class uuid) is '
domain: classes
primary_entity: class_invite
purpose: Refuse an e-mail invite unless the actor teaches an open class of an active organization (E14, E24)
reads: classes, class_members, org_members, organizations
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_find_invitee_by_email(p_email text) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select u.id from auth.users u where lower(u.email::text) = lower(btrim(coalesce(p_email, ''))) limit 1
$$;

REVOKE ALL ON FUNCTION public.fc_classes_find_invitee_by_email(p_email text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_find_invitee_by_email(p_email text) TO service_role;

comment on function public.fc_classes_find_invitee_by_email(p_email text) is '
domain: classes
primary_entity: class_invite
purpose: The account that owns an e-mail, or null, for the class-invite Edge Function (E14, E20); never exposed to a signed-in user
reads: auth.users
writes: none
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_take_invite_quota(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_hash text := public.fc_classes_hash_invite_email(p_email);
  v_day date := (now() at time zone 'utc')::date;
  v_limit integer := public.fc_classes_get_invite_limit('limits.class_invites_per_teacher_day', 50);
  v_system integer := public.fc_classes_get_invite_limit('limits.class_invites_system_day', 2000);
  v_hours integer := public.fc_classes_get_invite_limit('limits.class_invite_resend_hours', 24);
  v_sent integer;
begin
  perform public.fc_classes_assert_invite_class(p_actor, p_class);
  -- The same address in the same class once per window, whether it has an account or not (the answer is the same).
  if exists (
    select 1 from public.class_invites i
    where i.class_id = p_class and i.kind = 'email' and i.revoked_at is null and i.created_at > now() - make_interval(hours => v_hours)
      and ((p_invitee is not null and i.invitee_user_id = p_invitee) or i.email_hash = v_hash)
  ) then
    raise exception 'this address was invited to the class a moment ago' using errcode = '53400';
  end if;
  -- One reservation at a time for the whole system: the total is a sum, which a row lock cannot protect.
  perform pg_advisory_xact_lock(hashtextextended('class_invite_system_quota', 0));
  if (select coalesce(sum(q.sent), 0) from public.invite_quota q where q.day = v_day) >= v_system then
    raise exception 'the system limit of invitations for today is reached' using errcode = '53400';
  end if;
  if v_limit < 1 then
    raise exception 'e-mail invitations are switched off' using errcode = '53400';
  end if;
  -- One statement takes the place or finds none left, so two requests at the last place cannot both pass (E37, AC-26).
  insert into public.invite_quota as q (user_id, day, sent) values (p_actor, v_day, 1)
  on conflict (user_id, day) do update set sent = q.sent + 1, updated_at = now() where q.sent < v_limit
  returning q.sent into v_sent;
  if v_sent is null then
    raise exception 'the daily limit of invitations is reached' using errcode = '53400';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_take_invite_quota(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_take_invite_quota(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) TO service_role;

comment on function public.fc_classes_take_invite_quota(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) is '
domain: classes
primary_entity: invite_quota
purpose: Check the actor teaches the class, then take one place of the daily, system and resend limits for an e-mail invite (E37, AC-26)
reads: classes, class_members, org_members, organizations, class_invites, invite_quota, app_settings
writes: invite_quota
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_release_invite_quota(p_actor uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  update public.invite_quota set sent = sent - 1, updated_at = now()
  where user_id = p_actor and day = (now() at time zone 'utc')::date and sent > 0
$$;

REVOKE ALL ON FUNCTION public.fc_classes_release_invite_quota(p_actor uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_release_invite_quota(p_actor uuid) TO service_role;

comment on function public.fc_classes_release_invite_quota(p_actor uuid) is '
domain: classes
primary_entity: invite_quota
purpose: Give back the place of an invite the mail service refused: a failed send does not use the limit (E37)
reads: none
writes: invite_quota
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_create_email_invite(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_hash text := public.fc_classes_hash_invite_email(p_email);
  v_id uuid;
begin
  perform public.fc_classes_assert_invite_class(p_actor, p_class);
  -- Someone already in the class is not invited again; the teacher is told the same thing either way.
  if p_invitee is not null and exists (select 1 from public.class_members m where m.class_id = p_class and m.user_id = p_invitee and m.left_at is null) then
    return null;
  end if;
  select i.id into v_id from public.class_invites i
  where i.class_id = p_class and i.kind = 'email' and i.accepted_at is null and i.revoked_at is null and (i.expires_at is null or i.expires_at > now())
    and ((p_invitee is not null and i.invitee_user_id = p_invitee) or (p_invitee is null and i.email_hash = v_hash))
  limit 1;
  if found then
    return v_id;
  end if;
  -- An address with an account is matched by the account, one without by its hash until that person signs up.
  insert into public.class_invites (class_id, kind, invitee_user_id, email_hash, expires_at, created_by)
  values (p_class, 'email', p_invitee, case when p_invitee is null then v_hash end, now() + interval '14 days', p_actor)
  returning id into v_id;
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_create_email_invite(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_create_email_invite(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) TO service_role;

comment on function public.fc_classes_create_email_invite(p_actor uuid, p_class uuid, p_email text, p_invitee uuid) is '
domain: classes
primary_entity: class_invite
purpose: Record a pending invite to a class by e-mail for an account, or for an address without one (E14, E20)
reads: classes, class_members, org_members, organizations, class_invites
writes: class_invites
access: service_role
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_attach_email_invites(p_user uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  -- Invites sent to an address that had no account belong to the account that now owns the address, once it is confirmed.
  update public.class_invites i set invitee_user_id = p_user, email_hash = null
  from auth.users u
  where u.id = p_user and u.email is not null and u.email_confirmed_at is not null
    and i.kind = 'email' and i.invitee_user_id is null and i.accepted_at is null and i.revoked_at is null
    and i.email_hash = public.fc_classes_hash_invite_email(u.email::text)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_attach_email_invites(p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_attach_email_invites(p_user uuid) is '
domain: classes
primary_entity: class_invite
purpose: Hand the pending invites of a confirmed e-mail address to the account that owns it (E14)
reads: auth.users
writes: class_invites
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_list_my_class_invites() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_classes_attach_email_invites(v_user);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'class_id', c.id, 'class_name', c.name, 'org_name', o.name,
      'invited_by', p.display_name, 'created_at', i.created_at, 'expires_at', i.expires_at) order by i.created_at desc, i.id)
    from public.class_invites i
    join public.classes c on c.id = i.class_id
    left join public.organizations o on o.id = c.owner_org_id
    left join public.user_profiles p on p.user_id = i.created_by
    where i.kind = 'email' and i.invitee_user_id = v_user and i.accepted_at is null and i.revoked_at is null
      and (i.expires_at is null or i.expires_at > now()) and c.archived_at is null and (c.owner_org_id is null or o.status = 'active')
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_my_class_invites() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_list_my_class_invites() TO authenticated;

comment on function public.fc_classes_list_my_class_invites() is '
domain: classes
primary_entity: class_invite
purpose: The pending e-mail invites of the signed-in person, after handing them the ones sent to their address before they signed up (E14)
reads: class_invites, classes, organizations, user_profiles, auth.users
writes: class_invites
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_classes_accept_class_invite(p_invite uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_invite public.class_invites;
  v_class public.classes;
  v_member public.class_members;
  v_was_member boolean;
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_classes_attach_email_invites(v_user);
  if not exists (select 1 from public.user_profiles where user_id = v_user) then
    raise exception 'set a display name before joining a class' using errcode = '23502';
  end if;
  select * into v_invite from public.class_invites i where i.id = p_invite and i.kind = 'email' and i.invitee_user_id = v_user for update;
  if not found or v_invite.accepted_at is not null or v_invite.revoked_at is not null or (v_invite.expires_at is not null and v_invite.expires_at <= now()) then
    raise exception 'no such invite' using errcode = 'P0002';
  end if;
  select * into v_class from public.classes c where c.id = v_invite.class_id for share;
  if v_class.archived_at is not null then
    raise exception 'no such invite' using errcode = 'P0002';
  end if;
  if v_class.owner_org_id is not null then
    perform public.fc_organizations_assert_org_active(v_class.owner_org_id);
  end if;
  select * into v_member from public.class_members m where m.class_id = v_class.id and m.user_id = v_user for update;
  v_was_member := found;
  if v_was_member and v_member.role = 'teacher' then
    raise exception 'a teacher of the class cannot join it as a student' using errcode = '23514';
  end if;
  update public.class_invites set accepted_at = now() where id = v_invite.id;
  if v_was_member and v_member.left_at is null then
    return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', true);
  end if;
  insert into public.class_members (class_id, user_id, role) values (v_class.id, v_user, 'student')
  on conflict (class_id, user_id) do update set left_at = null, joined_at = now();
  insert into public.class_member_periods (class_id, user_id, role, joined_via) values (v_class.id, v_user, 'student', 'email');
  return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', false);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_accept_class_invite(p_invite uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_accept_class_invite(p_invite uuid) TO authenticated;

comment on function public.fc_classes_accept_class_invite(p_invite uuid) is '
domain: classes
primary_entity: class_invite
purpose: The invited person accepts an e-mail invite and joins the class as a student, with a new membership period (E14)
reads: class_invites, classes, class_members, organizations, user_profiles
writes: class_invites, class_members, class_member_periods
access: authenticated
sync_impact: class_members
';

