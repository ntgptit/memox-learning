-- Support chat §7.5 (SUP-21): an agent's reply marks the conversation's new-message notifications read for every agent.
-- Rollback plan: re-apply the previous body of fc_support_create_reply (git history of its schema file).

CREATE OR REPLACE FUNCTION public.fc_support_create_reply(p_user_id uuid, p_id uuid, p_body text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_agent uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_conv public.support_conversations;
  v_msg public.support_messages;
  v_name text;
  v_was_closed boolean;
begin
  if not (select public.fc_support_check_agent()) then
    raise exception 'support role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_id is null then
    raise exception 'a user and a message id are required' using errcode = '22023';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then
    raise exception 'a message has 1 to 2000 characters' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'no such user' using errcode = 'P0002';
  end if;

  -- The same id sent again returns the saved row (SUP-05); an id of another conversation is refused.
  select * into v_msg from public.support_messages where id = p_id;
  if found then
    if v_msg.user_id <> p_user_id or v_msg.sender_kind <> 'agent' then
      raise exception 'message id already in use' using errcode = '42501';
    end if;
    return jsonb_build_object('message', to_jsonb(v_msg), 'duplicate', true);
  end if;

  insert into public.support_conversations (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into v_conv from public.support_conversations where user_id = p_user_id for update;

  select * into v_msg from public.support_messages where id = p_id;
  if found then
    if v_msg.user_id <> p_user_id or v_msg.sender_kind <> 'agent' then
      raise exception 'message id already in use' using errcode = '42501';
    end if;
    return jsonb_build_object('message', to_jsonb(v_msg), 'duplicate', true);
  end if;

  v_was_closed := v_conv.status = 'closed';
  -- The person sees this name; without a profile the client shows the team name (SUP-04).
  select display_name into v_name from public.user_profiles where user_id = v_agent;

  insert into public.support_messages (id, conversation_id, user_id, sender_kind, sender_id, sender_name, body, created_at)
  values (p_id, v_conv.id, p_user_id, 'agent', v_agent, v_name, v_body, clock_timestamp())
  returning * into v_msg;

  update public.support_conversations
     set status = 'waiting_user', last_message_at = v_msg.created_at, last_message_by = 'agent', closed_at = null,
         agent_read_at = greatest(agent_read_at, v_msg.created_at)
   where id = v_conv.id;

  if v_was_closed then
    insert into public.support_messages (conversation_id, user_id, sender_kind, system_event, created_at)
    values (v_conv.id, p_user_id, 'system', 'reopened', clock_timestamp());
  end if;

  -- The payload names the conversation only: the text of the message never goes into a notification (SUP-10).
  perform public.fc_notifications_create_notification(
    p_user_id, 'support.reply', jsonb_build_object('conversation_id', v_conv.id),
    'support_conversation', v_conv.id, 'support:' || v_conv.id::text);
  -- The inbox is shared (SUP-21): once one agent has read or answered, no agent is told about this conversation any more.
  update public.notifications set read_at = now()
   where kind = 'support.new_message' and dedupe_key = 'support-agent:' || v_conv.id::text and read_at is null;

  return jsonb_build_object('message', to_jsonb(v_msg), 'duplicate', false);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_create_reply(p_user_id uuid, p_id uuid, p_body text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_create_reply(p_user_id uuid, p_id uuid, p_body text) TO authenticated;

comment on function public.fc_support_create_reply(p_user_id uuid, p_id uuid, p_body text) is '
domain: support
primary_entity: message
purpose: A support agent answers a user (creates the conversation when the agent starts it, reopens a closed one, notifies the user, marks the agents'' new-message notifications read, idempotent by id)
reads: support_conversations, support_messages, user_profiles
writes: support_conversations, support_messages, notifications
access: authenticated
sync_impact: user_support
';
