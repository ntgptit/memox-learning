-- Create fc_support_list_conversations (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_list_conversations.sql.
CREATE OR REPLACE FUNCTION public.fc_support_list_conversations(p_status text DEFAULT NULL::text, p_query text DEFAULT NULL::text, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 30) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 30), 1), 100);
  v_query text := nullif(btrim(coalesce(p_query, '')), '');
  v_pattern text;
  v_result jsonb;
begin
  if not (select public.fc_support_check_agent()) then
    raise exception 'support role required' using errcode = '42501';
  end if;
  if p_status is not null and p_status not in ('open', 'waiting_user', 'closed') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  if v_query is not null and char_length(v_query) > 100 then
    raise exception 'search text is too long' using errcode = '22023';
  end if;
  if v_query is not null then
    v_pattern := '%' || replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  select coalesce(jsonb_agg(row_json order by last_message_at desc, id desc), '[]'::jsonb) into v_result
  from (
    select c.id, c.last_message_at,
      jsonb_build_object(
        'id', c.id,
        'user_id', c.user_id,
        'status', c.status,
        'last_message_at', c.last_message_at,
        'last_message_by', c.last_message_by,
        'blocked_until', c.blocked_until,
        'display_name', p.display_name,
        'email_masked', regexp_replace(coalesce(u.email, ''), '^(.).*(@.*)$', '\1***\2'),
        'unread_count', (select count(*) from public.support_messages m
                          where m.conversation_id = c.id and m.sender_kind = 'user' and m.created_at > c.agent_read_at),
        'preview', (select left(m.body, 120) from public.support_messages m
                     where m.conversation_id = c.id and m.sender_kind <> 'system' and m.hidden_at is null
                     order by m.created_at desc, m.id desc limit 1)
      ) as row_json
    from public.support_conversations c
    join auth.users u on u.id = c.user_id
    left join public.user_profiles p on p.user_id = c.user_id
    where (p_status is null or c.status = p_status)
      and (p_before is null or c.last_message_at < p_before)
      and (v_pattern is null or p.display_name ilike v_pattern or u.email ilike v_pattern)
    order by c.last_message_at desc, c.id desc
    limit v_limit
  ) page;
  return v_result;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_list_conversations(p_status text, p_query text, p_before timestamp with time zone, p_limit integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_list_conversations(p_status text, p_query text, p_before timestamp with time zone, p_limit integer) TO authenticated;

comment on function public.fc_support_list_conversations(p_status text, p_query text, p_before timestamp with time zone, p_limit integer) is '
domain: support
primary_entity: conversation
purpose: The shared support inbox for agents: newest first, filter by status, search by display name or e-mail, e-mail masked
reads: support_conversations, support_messages, user_profiles, auth.users
writes: none
access: authenticated
sync_impact: none
';
