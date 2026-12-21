-- Realtime for the support inbox (docs/product/features/support-chat.md section 7.3, C12, C14, AC-S08, AC-S09).
-- Rollback plan: drop the two triggers and the two policies below (nothing depends on them).

-- A message of a user or an agent, or a change of status, announces itself on the private channel support:inbox. Markers of the system are not announced.
CREATE TRIGGER trg_support_messages__after_insert_broadcast AFTER INSERT ON public.support_messages
    FOR EACH ROW WHEN (new.sender_kind <> 'system'::text) EXECUTE FUNCTION private.fc_support_broadcast_inbox_trigger();
CREATE TRIGGER trg_support_conversations__after_update_broadcast AFTER UPDATE OF status ON public.support_conversations
    FOR EACH ROW WHEN (old.status IS DISTINCT FROM new.status) EXECUTE FUNCTION private.fc_support_broadcast_inbox_trigger();

-- Who may listen on, and send Presence to, the support channels: the agents only (admin, super_admin). The topic is checked here, in the
-- database, not by the page. support:inbox is the inbox, support:conv:<uuid> a conversation open on an agent's screen (who else is here, C12).
CREATE POLICY support_channels__select__agent ON realtime.messages FOR SELECT TO authenticated
    USING (((SELECT realtime.topic()) = 'support:inbox' OR (SELECT realtime.topic()) ~ '^support:conv:[0-9a-f-]{36}$')
           AND (SELECT public.fc_support_check_agent()));
CREATE POLICY support_channels__insert__agent ON realtime.messages FOR INSERT TO authenticated
    WITH CHECK (((SELECT realtime.topic()) = 'support:inbox' OR (SELECT realtime.topic()) ~ '^support:conv:[0-9a-f-]{36}$')
           AND (SELECT public.fc_support_check_agent()));
