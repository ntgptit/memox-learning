-- M40 (BUG-05): marks carry "seen", the updated_at of the version the device showed; read, read_all and opened cover only that version.
-- Rollback plan: re-apply the previous body from supabase/migrations history (marks without "seen" keep working either way).

CREATE OR REPLACE FUNCTION public.fc_notifications_apply_marks(p_marks jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  v_user uuid := (select auth.uid());
  v_mark jsonb;
  v_at timestamptz;
  v_seen timestamptz;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_marks is null or jsonb_typeof(p_marks) <> 'array' then
    raise exception 'marks must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_marks) > 500 then
    raise exception 'at most 500 marks per call' using errcode = '22023';
  end if;

  for v_mark in select value from jsonb_array_elements(p_marks)
  loop
    -- A mark carries the time the person did it on the device; it can never be in the future.
    begin
      v_at := least(coalesce((v_mark ->> 'at')::timestamptz, now()), now());
    exception when others then
      v_at := now();
    end;
    -- "seen" is the server updated_at of the version the device showed; a mark never covers a later version.
    -- Without it (older clients) each operation keeps its earlier rule. Devices keep milliseconds, so updated_at is compared at that precision.
    begin
      v_seen := (v_mark ->> 'seen')::timestamptz;
      if v_seen > now() then
        v_seen := now();
      end if;
    exception when others then
      v_seen := null;
    end;

    if v_mark ->> 'op' = 'opened' then
      insert into public.notification_state (owner_id, last_opened_at) values (v_user, coalesce(v_seen, v_at))
      on conflict (owner_id) do update set last_opened_at = greatest(public.notification_state.last_opened_at, excluded.last_opened_at);
    elsif v_mark ->> 'op' = 'read' then
      v_id := null;
      if v_mark ->> 'id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        v_id := (v_mark ->> 'id')::uuid;
      end if;
      update public.notifications set read_at = v_at
       where id = v_id and recipient_id = v_user and read_at is null and (v_seen is null or date_trunc('milliseconds', updated_at) <= v_seen);
    elsif v_mark ->> 'op' = 'read_all' then
      update public.notifications set read_at = v_at
       where recipient_id = v_user and read_at is null and not actionable and date_trunc('milliseconds', updated_at) <= coalesce(v_seen, v_at);
    end if;
  end loop;
end;
$_$;

REVOKE ALL ON FUNCTION public.fc_notifications_apply_marks(p_marks jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_notifications_apply_marks(p_marks jsonb) TO authenticated;

comment on function public.fc_notifications_apply_marks(p_marks jsonb) is '
domain: notifications
primary_entity: marks
purpose: Apply marks
reads: none
writes: notifications
access: authenticated
sync_impact: notifications
';
