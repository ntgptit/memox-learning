CREATE OR REPLACE FUNCTION public.fc_exams_join_arena_event(p_event_id uuid, p_public_opt_in boolean DEFAULT false, p_display_name text DEFAULT ''::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_event public.exam_arena_events;
  v_public boolean := coalesce(p_public_opt_in, false);
  v_name text := btrim(coalesce(p_display_name, ''));
  v_entry public.exam_arena_entries;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_event from public.exam_arena_events e where e.id = p_event_id and e.published;
  if not found then
    raise exception 'unknown arena event' using errcode = '22023';
  end if;
  if now() >= v_event.ends_at then
    raise exception 'the arena event is closed' using errcode = '55000';
  end if;
  if char_length(v_name) > 60 then
    raise exception 'the display name holds at most 60 characters' using errcode = '22023';
  end if;
  if v_public and v_name = '' then
    select left(btrim(coalesce(p.display_name, '')), 60) into v_name from public.user_profiles p where p.user_id = v_user;
    v_name := coalesce(v_name, '');
  end if;
  if v_public and v_name = '' then
    raise exception 'a public entry needs a display name' using errcode = '22023';
  end if;
  if not v_public then
    v_name := '';
  end if;
  insert into public.exam_arena_entries (event_id, user_id, public_opt_in, display_name)
  values (v_event.id, v_user, v_public, v_name)
  on conflict (event_id, user_id) do update set public_opt_in = excluded.public_opt_in, display_name = excluded.display_name
  returning * into v_entry;
  return public.fc_exams_get_arena_entry_json(v_entry) || jsonb_build_object('status', public.fc_exams_get_arena_status(v_event));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_join_arena_event(p_event_id uuid, p_public_opt_in boolean, p_display_name text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_join_arena_event(p_event_id uuid, p_public_opt_in boolean, p_display_name text) TO authenticated;

comment on function public.fc_exams_join_arena_event(p_event_id uuid, p_public_opt_in boolean, p_display_name text) is '
domain: exams
primary_entity: arena_entry
purpose: Join a published live mock arena event that has not closed, anonymous unless the learner opts in to show a display name
reads: exam_arena_events, user_profiles, exam_arena_entries
writes: exam_arena_entries
access: authenticated
sync_impact: none
';
