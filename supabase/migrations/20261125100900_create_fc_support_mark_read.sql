-- Create fc_support_mark_read (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_mark_read.sql.
CREATE OR REPLACE FUNCTION public.fc_support_mark_read(p_conversation uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_support_check_agent()) then
    raise exception 'support role required' using errcode = '42501';
  end if;
  update public.support_conversations
     set agent_read_at = greatest(agent_read_at, last_message_at)
   where id = p_conversation and agent_read_at < last_message_at;
  if not found and not exists (select 1 from public.support_conversations where id = p_conversation) then
    raise exception 'no such conversation' using errcode = 'P0002';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_mark_read(p_conversation uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_support_mark_read(p_conversation uuid) TO authenticated;

comment on function public.fc_support_mark_read(p_conversation uuid) is '
domain: support
primary_entity: conversation
purpose: A support agent marks a conversation read up to its latest message
reads: none
writes: support_conversations
access: authenticated
sync_impact: user_support
';
