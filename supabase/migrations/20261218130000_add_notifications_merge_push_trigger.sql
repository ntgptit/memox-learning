-- M40 (BUG-03): a support reply merged into an unread notification pushes again, at most once per 10 quiet minutes per conversation.
-- The merge in fc_notifications_create_notification raises count and sets updated_at; old.updated_at is the previous reply, so a burst
-- of replies sends one push and a reply after 10 minutes without one sends the next. The push function checks the kind itself.
-- Rollback plan: drop trigger trg_notifications__after_merge_push on public.notifications; re-apply the comment of 20261218120000.

CREATE TRIGGER trg_notifications__after_merge_push AFTER UPDATE OF count ON public.notifications
    FOR EACH ROW
    WHEN (new.count > old.count and old.updated_at < now() - interval '10 minutes')
    EXECUTE FUNCTION private.fc_notifications_push_trigger();

comment on function private.fc_notifications_push_trigger() is '
domain: notifications
primary_entity: push
purpose: Trigger: after a notification of a pushed kind is inserted, or merged after 10 quiet minutes, call the push Edge Function (pg_net) with the shared secret kept in the Vault; never fails the write
reads: vault.decrypted_secrets
writes: net.http_request_queue
access: trigger
sync_impact: none
';
