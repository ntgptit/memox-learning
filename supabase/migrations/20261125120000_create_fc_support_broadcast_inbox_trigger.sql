-- Create fc_support_broadcast_inbox_trigger (docs/product/features/support-chat.md section 7.3). Definition: supabase/schemas/private/functions/support/fc_support_broadcast_inbox_trigger.sql.
CREATE OR REPLACE FUNCTION private.fc_support_broadcast_inbox_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- A signal for the agents' open inbox only: ids and a status, never the text of a message (SUP-10). The inbox reads the rest by RPC,
  -- where the role is checked. A broadcast that fails must never undo the message it announces: the message matters more than the signal.
  begin
    if tg_table_name = 'support_messages' then
      perform realtime.send(
        jsonb_build_object('conversation_id', new.conversation_id, 'message_id', new.id, 'sender_kind', new.sender_kind),
        'message', 'support:inbox', true);
    else
      perform realtime.send(
        jsonb_build_object('conversation_id', new.id, 'status', new.status),
        'status', 'support:inbox', true);
    end if;
  exception when others then
    raise warning 'support inbox broadcast failed: %', sqlerrm;
  end;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_support_broadcast_inbox_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_support_broadcast_inbox_trigger() is '
domain: support
primary_entity: inbox
purpose: Trigger: tell the agents'' open inbox that a message arrived or a conversation changed status (ids only, never fails the write)
reads: none
writes: realtime.messages
access: trigger
sync_impact: none
';
