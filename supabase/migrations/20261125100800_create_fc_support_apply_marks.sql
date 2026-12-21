-- Create fc_support_apply_marks (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_apply_marks.sql.
CREATE OR REPLACE FUNCTION public.fc_support_apply_marks(p_marks jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_mark jsonb;
  v_through timestamptz;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_marks is null or jsonb_typeof(p_marks) <> 'array' then
    raise exception 'marks must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_marks) > 100 then
    raise exception 'at most 100 marks per call' using errcode = '22023';
  end if;

  for v_mark in select value from jsonb_array_elements(p_marks)
  loop
    -- "through" is the server time of the newest message the device showed, never the device clock (SUP-07).
    if v_mark ->> 'op' = 'read' then
      begin
        v_through := least((v_mark ->> 'through')::timestamptz, clock_timestamp());
      exception when others then
        v_through := null;
      end;
      if v_through is not null then
        update public.support_conversations
           set user_read_at = greatest(user_read_at, v_through)
         where user_id = v_user and user_read_at < v_through;
      end if;
    end if;
  end loop;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_apply_marks(p_marks jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_apply_marks(p_marks jsonb) TO authenticated;

comment on function public.fc_support_apply_marks(p_marks jsonb) is '
domain: support
primary_entity: marks
purpose: Move the caller''s own read mark forward (marks only advance; idempotent)
reads: none
writes: support_conversations
access: authenticated
sync_impact: user_support
';
