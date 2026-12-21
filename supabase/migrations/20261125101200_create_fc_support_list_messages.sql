-- Create fc_support_list_messages (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_list_messages.sql.
CREATE OR REPLACE FUNCTION public.fc_support_list_messages(p_conversation uuid, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 50) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_caller uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_agent boolean;
  v_conv public.support_conversations;
  v_result jsonb;
begin
  if v_caller is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  v_agent := (select public.fc_support_check_agent());
  select * into v_conv from public.support_conversations where id = p_conversation;
  -- A conversation of someone else looks like one that does not exist.
  if not found or (not v_agent and v_conv.user_id <> v_caller) then
    raise exception 'no such conversation' using errcode = 'P0002';
  end if;

  select coalesce(jsonb_agg(row_json order by created_at desc, id desc), '[]'::jsonb) into v_result
  from (
    select m.id, m.created_at,
      case when v_agent then
        jsonb_build_object(
          'id', m.id, 'conversation_id', m.conversation_id, 'sender_kind', m.sender_kind, 'sender_id', m.sender_id,
          'sender_name', m.sender_name, 'body', m.body, 'system_event', m.system_event,
          'hidden_at', m.hidden_at, 'hidden_reason', m.hidden_reason, 'created_at', m.created_at)
      else
        -- The owner never sees who answered (only the name shown), nor why a message was hidden; a hidden answer has no text.
        jsonb_build_object(
          'id', m.id, 'conversation_id', m.conversation_id, 'sender_kind', m.sender_kind,
          'sender_name', m.sender_name,
          'body', case when m.hidden_at is not null and m.sender_kind <> 'user' then null else m.body end,
          'system_event', m.system_event, 'hidden_at', m.hidden_at, 'created_at', m.created_at)
      end as row_json
    from public.support_messages m
    where m.conversation_id = v_conv.id and (p_before is null or m.created_at < p_before)
    order by m.created_at desc, m.id desc
    limit v_limit
  ) page;
  return v_result;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_list_messages(p_conversation uuid, p_before timestamp with time zone, p_limit integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_list_messages(p_conversation uuid, p_before timestamp with time zone, p_limit integer) TO authenticated;

comment on function public.fc_support_list_messages(p_conversation uuid, p_before timestamp with time zone, p_limit integer) is '
domain: support
primary_entity: message
purpose: One page of a conversation, newest first: for an agent, any conversation in full; for the owner, only their own, without the agent id and the reason a message was hidden
reads: support_conversations, support_messages
writes: none
access: authenticated
sync_impact: none
';
