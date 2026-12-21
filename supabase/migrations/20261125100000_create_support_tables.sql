-- Support chat tables (docs/product/features/support-chat.md section 7.1): one conversation per user, messages with ids made on the device.
-- Rollback plan: drop table public.support_messages; drop table public.support_conversations (nothing else references them).

CREATE TABLE public.support_conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    last_message_at timestamp with time zone DEFAULT now() NOT NULL,
    last_message_by text DEFAULT 'user'::text NOT NULL,
    user_read_at timestamp with time zone DEFAULT '1970-01-01 00:00:00+00'::timestamp with time zone NOT NULL,
    agent_read_at timestamp with time zone DEFAULT '1970-01-01 00:00:00+00'::timestamp with time zone NOT NULL,
    blocked_until timestamp with time zone,
    closed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT support_conversations_pkey PRIMARY KEY (id),
    CONSTRAINT support_conversations_user_id_key UNIQUE (user_id),
    CONSTRAINT support_conversations_id_user_id_key UNIQUE (id, user_id),
    CONSTRAINT support_conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE,
    CONSTRAINT support_conversations_status_check CHECK (status = ANY (ARRAY['open'::text, 'waiting_user'::text, 'closed'::text])),
    CONSTRAINT support_conversations_last_message_by_check CHECK (last_message_by = ANY (ARRAY['user'::text, 'agent'::text, 'system'::text])),
    CONSTRAINT support_conversations_closed_at_check CHECK ((status = 'closed'::text) = (closed_at IS NOT NULL))
);

CREATE TABLE public.support_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    user_id uuid NOT NULL,
    sender_kind text NOT NULL,
    sender_id uuid,
    sender_name text,
    body text,
    system_event text,
    hidden_at timestamp with time zone,
    hidden_reason text,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT support_messages_pkey PRIMARY KEY (id),
    CONSTRAINT support_messages_conversation_fkey FOREIGN KEY (conversation_id, user_id)
        REFERENCES public.support_conversations (id, user_id) ON DELETE CASCADE,
    CONSTRAINT support_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT support_messages_sender_kind_check CHECK (sender_kind = ANY (ARRAY['user'::text, 'agent'::text, 'system'::text])),
    CONSTRAINT support_messages_system_event_check CHECK (system_event IS NULL OR system_event = ANY (ARRAY['received'::text, 'closed'::text, 'reopened'::text, 'auto_closed'::text])),
    CONSTRAINT support_messages_body_length_check CHECK (body IS NULL OR (char_length(body) >= 1 AND char_length(body) <= 2000)),
    CONSTRAINT support_messages_kind_content_check CHECK (
        (sender_kind = 'system'::text AND system_event IS NOT NULL AND body IS NULL)
        OR (sender_kind <> 'system'::text AND system_event IS NULL AND body IS NOT NULL)),
    CONSTRAINT support_messages_hidden_reason_check CHECK (hidden_reason IS NULL OR hidden_at IS NOT NULL)
);

CREATE INDEX idx_support_conversations__status_last_message ON public.support_conversations USING btree (status, last_message_at DESC);
CREATE INDEX idx_support_messages__conversation_created ON public.support_messages USING btree (conversation_id, created_at DESC, id DESC);
-- Serve the two foreign keys (the test foreign-key-indexes asks for an index that starts with their columns).
CREATE INDEX idx_support_messages__conversation_user ON public.support_messages USING btree (conversation_id, user_id);
CREATE INDEX idx_support_messages__sender_id ON public.support_messages USING btree (sender_id) WHERE sender_id IS NOT NULL;

CREATE TRIGGER trg_support_conversations__before_update BEFORE UPDATE ON public.support_conversations
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

ALTER TABLE public.support_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

-- Nobody writes these tables directly: only the support routines (security definer) do (SUP-02).
-- The owner may read the row; the columns that name an agent or give the reason a message was hidden are not granted.
REVOKE ALL ON TABLE public.support_conversations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.support_messages FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, user_id, status, last_message_at, last_message_by, user_read_at, agent_read_at, blocked_until, closed_at, created_at, updated_at)
    ON TABLE public.support_conversations TO authenticated;
GRANT SELECT (id, conversation_id, user_id, sender_kind, sender_name, body, system_event, hidden_at, created_at)
    ON TABLE public.support_messages TO authenticated;

CREATE POLICY support_conversations__select__owner ON public.support_conversations FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));
CREATE POLICY support_messages__select__owner ON public.support_messages FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));

COMMENT ON TABLE public.support_conversations IS 'One support conversation per user (support-chat.md SUP-01). Written only by fc_support_* routines.';
COMMENT ON COLUMN public.support_conversations.status IS 'open = waiting for the support team; waiting_user = the team answered; closed. Changed only in the same transaction as the message that causes it (SUP-08).';
COMMENT ON COLUMN public.support_conversations.last_message_at IS 'created_at of the newest user or agent message (system markers do not move it); sorts the inbox.';
COMMENT ON COLUMN public.support_conversations.last_message_by IS 'Who wrote the newest message: user or agent.';
COMMENT ON COLUMN public.support_conversations.user_read_at IS 'The user has seen every message created up to this server time. Only moves forward (SUP-07).';
COMMENT ON COLUMN public.support_conversations.agent_read_at IS 'The support team has seen every message created up to this server time. Only moves forward (SUP-07).';
COMMENT ON COLUMN public.support_conversations.blocked_until IS 'The user cannot send before this time (infinity = for good); null = not blocked (SUP-14).';
COMMENT ON COLUMN public.support_conversations.closed_at IS 'When the conversation was closed; null unless status = closed.';
COMMENT ON TABLE public.support_messages IS 'Messages of a support conversation. id is made on the device (idempotent retries, SUP-05); created_at is the server time and orders the messages.';
COMMENT ON COLUMN public.support_messages.user_id IS 'Owner of the conversation, copied so sync rules can filter without a subquery (offline-sync.md section 3).';
COMMENT ON COLUMN public.support_messages.sender_kind IS 'user | agent | system (marker such as closed or reopened; the client builds the sentence from system_event).';
COMMENT ON COLUMN public.support_messages.sender_id IS 'The account that wrote an agent or user message; never given to the owner (SUP-04).';
COMMENT ON COLUMN public.support_messages.sender_name IS 'Display name of the agent when the message was written; null shows as the team name (SUP-04).';
COMMENT ON COLUMN public.support_messages.hidden_reason IS 'Why an agent hid the message; never given to the owner.';
