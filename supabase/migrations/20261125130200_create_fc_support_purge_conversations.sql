-- Create fc_support_purge_conversations (docs/product/features/support-chat.md). Definition: supabase/schemas/public/functions/support/fc_support_purge_conversations.sql.
CREATE OR REPLACE FUNCTION public.fc_support_purge_conversations() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_close_days integer := greatest(public.fc_support_get_limit('support.auto_close_days', 7), 1);
  v_keep_days integer := greatest(public.fc_support_get_limit('support.retention_days', 365), 1);
  v_closed integer;
  v_deleted integer;
begin
  -- A conversation that waited more than auto_close_days for the person closes by itself, with a marker (SUP-15, section 4.4).
  with due as (
    update public.support_conversations
       set status = 'closed', closed_at = now()
     where status = 'waiting_user' and last_message_at < now() - make_interval(days => v_close_days)
    returning id, user_id
  ), marker as (
    insert into public.support_messages (conversation_id, user_id, sender_kind, system_event, created_at)
    select id, user_id, 'system', 'auto_closed', clock_timestamp() from due
    returning 1
  )
  select count(*) into v_closed from marker;

  -- A closed conversation is kept retention_days after it closed, then deleted with its messages (SUP-11).
  delete from public.support_conversations where status = 'closed' and closed_at < now() - make_interval(days => v_keep_days);
  get diagnostics v_deleted = row_count;

  return jsonb_build_object('auto_closed', v_closed, 'deleted', v_deleted);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_support_purge_conversations() FROM PUBLIC, anon, authenticated;

comment on function public.fc_support_purge_conversations() is '
domain: support
primary_entity: conversation
purpose: Daily job: close conversations that waited too long for the user, delete closed ones past their retention
reads: support_conversations, app_settings
writes: support_conversations, support_messages
access: internal
sync_impact: user_support
';
