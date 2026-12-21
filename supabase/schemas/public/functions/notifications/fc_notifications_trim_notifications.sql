CREATE OR REPLACE FUNCTION public.fc_notifications_trim_notifications(p_recipient uuid, p_cap integer DEFAULT 200) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_excess integer;
  v_count integer;
  v_removed integer := 0;
begin
  -- Review reminders keep their own cap (the 30 newest, NTF-13) and never count toward the cap of the other kinds.
  select count(*) - p_cap into v_excess from public.notifications
   where recipient_id = p_recipient and kind <> 'srs.review_reminder';
  if v_excess > 0 then
    delete from public.notifications
     where id in (
       select id from public.notifications
        where recipient_id = p_recipient and kind <> 'srs.review_reminder' and read_at is not null and not actionable
        order by counts_badge, updated_at, id
        limit v_excess
     );
    get diagnostics v_count = row_count;
    v_removed := v_count;
  end if;
  delete from public.notifications
   where id in (
     select id from public.notifications
      where recipient_id = p_recipient and kind = 'srs.review_reminder'
      order by created_at desc, id desc
      offset 30
   );
  get diagnostics v_count = row_count;
  return v_removed + v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_trim_notifications(p_recipient uuid, p_cap integer) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_trim_notifications(p_recipient uuid, p_cap integer) is '
domain: notifications
primary_entity: notifications
purpose: Trim notifications
reads: notifications
writes: notifications
access: internal
sync_impact: notifications
';
