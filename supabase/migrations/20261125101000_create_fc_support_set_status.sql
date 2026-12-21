-- Create fc_support_set_status (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_set_status.sql.
CREATE OR REPLACE FUNCTION public.fc_support_set_status(p_conversation uuid, p_status text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_conv public.support_conversations;
begin
  if not (select public.fc_support_check_agent()) then
    raise exception 'support role required' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('open', 'closed') then
    raise exception 'status must be open or closed' using errcode = '22023';
  end if;
  select * into v_conv from public.support_conversations where id = p_conversation for update;
  if not found then
    raise exception 'no such conversation' using errcode = 'P0002';
  end if;
  if v_conv.status = p_status then
    return v_conv.status;
  end if;

  if p_status = 'closed' then
    update public.support_conversations set status = 'closed', closed_at = now() where id = v_conv.id;
    insert into public.support_messages (conversation_id, user_id, sender_kind, system_event, created_at)
    values (v_conv.id, v_conv.user_id, 'system', 'closed', clock_timestamp());
  else
    update public.support_conversations set status = 'open', closed_at = null where id = v_conv.id;
    if v_conv.status = 'closed' then
      insert into public.support_messages (conversation_id, user_id, sender_kind, system_event, created_at)
      values (v_conv.id, v_conv.user_id, 'system', 'reopened', clock_timestamp());
    end if;
  end if;
  return p_status;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_set_status(p_conversation uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_set_status(p_conversation uuid, p_status text) TO authenticated;

comment on function public.fc_support_set_status(p_conversation uuid, p_status text) is '
domain: support
primary_entity: conversation
purpose: A support agent closes a conversation or puts it back to open (a marker message is added)
reads: support_conversations
writes: support_conversations, support_messages
access: authenticated
sync_impact: user_support
';
