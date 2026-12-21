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
