-- Support chat §7.5 (SUP-18): a user's message notifies every support agent but the sender.
-- Rollback plan: re-apply the previous body of fc_support_send_message (git history of supabase/schemas/public/functions/support/fc_support_send_message.sql).

CREATE OR REPLACE FUNCTION public.fc_support_send_message(p_id uuid, p_body text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_conv public.support_conversations;
  v_msg public.support_messages;
  v_first boolean;
  v_was_closed boolean;
  v_agent uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_id is null then
    raise exception 'a message id is required' using errcode = '22023';
  end if;

  -- A retry of a message that was already saved is not an error (SUP-05): the same id returns the same row.
  select * into v_msg from public.support_messages where id = p_id;
  if found then
    if v_msg.user_id <> v_user or v_msg.sender_kind <> 'user' then
      raise exception 'message id already in use' using errcode = '42501';
    end if;
    select * into v_conv from public.support_conversations where id = v_msg.conversation_id;
    return jsonb_build_object('message', to_jsonb(v_msg) - 'sender_id' - 'hidden_reason', 'status', v_conv.status, 'duplicate', true);
  end if;

  if not coalesce((select (s.value = 'true'::jsonb) from public.app_settings s where s.key = 'support.enabled'), false) then
    raise exception 'support chat is switched off' using errcode = 'SP003';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then
    raise exception 'a message has 1 to 2000 characters' using errcode = '22023';
  end if;

  insert into public.support_conversations (user_id) values (v_user) on conflict (user_id) do nothing;
  select * into v_conv from public.support_conversations where user_id = v_user for update;

  -- Two sends with the same id can race: the second one waits on the lock above, so look again.
  select * into v_msg from public.support_messages where id = p_id;
  if found then
    if v_msg.user_id <> v_user or v_msg.sender_kind <> 'user' then
      raise exception 'message id already in use' using errcode = '42501';
    end if;
    return jsonb_build_object('message', to_jsonb(v_msg) - 'sender_id' - 'hidden_reason', 'status', v_conv.status, 'duplicate', true);
  end if;

  if v_conv.blocked_until is not null and v_conv.blocked_until > now() then
    raise exception 'sending is blocked' using errcode = 'SP001', detail = v_conv.blocked_until::text;
  end if;
  if (select count(*) from public.support_messages
       where conversation_id = v_conv.id and sender_kind = 'user' and created_at > clock_timestamp() - interval '1 minute')
       >= public.fc_support_get_limit('support.rate_per_minute', 20)
     or (select count(*) from public.support_messages
          where conversation_id = v_conv.id and sender_kind = 'user' and created_at > clock_timestamp() - interval '1 day')
       >= public.fc_support_get_limit('support.rate_per_day', 200) then
    raise exception 'too many messages, try again later' using errcode = 'SP002';
  end if;

  v_first := not exists (select 1 from public.support_messages where conversation_id = v_conv.id);
  v_was_closed := v_conv.status = 'closed';

  insert into public.support_messages (id, conversation_id, user_id, sender_kind, sender_id, body, created_at)
  values (p_id, v_conv.id, v_user, 'user', v_user, v_body, clock_timestamp())
  returning * into v_msg;

  update public.support_conversations
     set status = 'open', last_message_at = v_msg.created_at, last_message_by = 'user', closed_at = null
   where id = v_conv.id;

  -- System markers after the message: "reopened" when a closed conversation comes back, "received" for the
  -- first message of a new or reopened conversation (the client turns it into the reply-time hint).
  if v_was_closed then
    insert into public.support_messages (conversation_id, user_id, sender_kind, system_event, created_at)
    values (v_conv.id, v_user, 'system', 'reopened', clock_timestamp());
  end if;
  if v_first or v_was_closed then
    insert into public.support_messages (conversation_id, user_id, sender_kind, system_event, created_at)
    values (v_conv.id, v_user, 'system', 'received', clock_timestamp());
  end if;

  -- Every support agent but the sender is told (SUP-18); the payload names the conversation only (SUP-10). Unread rows of one
  -- conversation merge, so a burst of messages is one row and at most one push per 10 quiet minutes (SUP-19, SUP-20).
  for v_agent in select distinct r.user_id from public.user_roles r
                 join public.role_permissions rp on rp.role_code = r.role_code and rp.permission_code = 'support.answer'
                 where r.user_id <> v_user
  loop
    perform public.fc_notifications_create_notification(v_agent, 'support.new_message', jsonb_build_object('conversation_id', v_conv.id),
      'support_conversation', v_conv.id, 'support-agent:' || v_conv.id::text);
  end loop;

  return jsonb_build_object('message', to_jsonb(v_msg) - 'sender_id' - 'hidden_reason', 'status', 'open', 'duplicate', false);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_send_message(p_id uuid, p_body text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_send_message(p_id uuid, p_body text) TO authenticated;

comment on function public.fc_support_send_message(p_id uuid, p_body text) is '
domain: support
primary_entity: message
purpose: Send the caller''s own message to the support team (creates the conversation, reopens a closed one, notifies the other agents, idempotent by id). Errors: SP001 blocked, SP002 too many messages, SP003 switched off
reads: support_conversations, support_messages, app_settings, user_roles, role_permissions
writes: support_conversations, support_messages, notifications
access: authenticated
sync_impact: user_support
';
