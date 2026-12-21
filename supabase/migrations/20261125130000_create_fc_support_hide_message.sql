-- Create fc_support_hide_message (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_hide_message.sql.
CREATE OR REPLACE FUNCTION public.fc_support_hide_message(p_message uuid, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_reason text := btrim(coalesce(p_reason, ''), E' \t\r\n');
  v_msg public.support_messages;
begin
  if not (select public.fc_support_check_agent()) then
    raise exception 'support role required' using errcode = '42501';
  end if;
  if char_length(v_reason) < 1 or char_length(v_reason) > 500 then
    raise exception 'a reason of 1 to 500 characters is required' using errcode = '22023';
  end if;
  select * into v_msg from public.support_messages where id = p_message for update;
  if not found or v_msg.sender_kind = 'system' then
    raise exception 'no such message' using errcode = 'P0002';
  end if;
  if v_msg.hidden_at is not null then
    return; -- already hidden: nothing changes, nothing is audited twice
  end if;

  update public.support_messages set hidden_at = now(), hidden_reason = v_reason where id = p_message;
  -- The audit row names the message and the conversation, never the text of the message (SUP-10).
  perform public.fc_admin_write_audit(
    'support.message_hidden', 'support_message', p_message::text,
    null, jsonb_build_object('conversation_id', v_msg.conversation_id, 'sender_kind', v_msg.sender_kind), v_reason);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_hide_message(p_message uuid, p_reason text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_hide_message(p_message uuid, p_reason text) TO authenticated;

comment on function public.fc_support_hide_message(p_message uuid, p_reason text) is '
domain: support
primary_entity: message
purpose: A support agent hides a message with a reason (audited; the owner still sees an own message marked hidden, and no text of a hidden answer)
reads: support_messages
writes: support_messages, admin_audit_logs
access: authenticated
sync_impact: user_support
';
