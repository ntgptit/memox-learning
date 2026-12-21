CREATE OR REPLACE FUNCTION public.fc_notifications_purge_notifications(p_keep_read interval DEFAULT '30 days'::interval, p_cap integer DEFAULT 200) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_removed integer := 0;
  v_count integer;
  v_recipient uuid;
begin
  -- A row whose time ran out (an invitation) stops waiting for an action; it stays as history.
  update public.notifications set actionable = false, resolved_at = coalesce(resolved_at, expires_at)
   where actionable and expires_at is not null and expires_at < now();

  delete from public.notifications
   where read_at is not null and not actionable and read_at < now() - p_keep_read;
  get diagnostics v_count = row_count;
  v_removed := v_removed + v_count;

  for v_recipient in
    select recipient_id from public.notifications group by recipient_id
     having count(*) filter (where kind <> 'srs.review_reminder') > p_cap or count(*) filter (where kind = 'srs.review_reminder') > 30
  loop
    v_removed := v_removed + public.fc_notifications_trim_notifications(v_recipient, p_cap);
  end loop;
  return v_removed;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_purge_notifications(p_keep_read interval, p_cap integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_purge_notifications(p_keep_read interval, p_cap integer) is '
domain: notifications
primary_entity: notifications
purpose: Purge notifications
reads: notifications
writes: notifications
access: internal
sync_impact: notifications
';
