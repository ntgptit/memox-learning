-- Curated decks linked to a learnable story (WBS 21.9; docs/product/features/stories.md STY-55). Their cards are matched against the story's
-- text on the server (STY-56); learners only see the resulting marked words, so the table is not synced.
-- Rollback plan: drop table public.story_decks (the deck-sourced marked words stay until the next match).
CREATE TABLE public.story_decks (
    story_id uuid NOT NULL,
    curated_deck_id uuid NOT NULL,
    "position" integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_decks_pkey PRIMARY KEY (story_id, curated_deck_id),
    CONSTRAINT story_decks_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE,
    CONSTRAINT story_decks_curated_deck_id_fkey FOREIGN KEY (curated_deck_id) REFERENCES public.curated_decks (id) ON DELETE CASCADE,
    CONSTRAINT story_decks_position_check CHECK ("position" > 0)
);

CREATE INDEX idx_story_decks__curated_deck_id ON public.story_decks USING btree (curated_deck_id);

CREATE TRIGGER trg_story_decks__before_update BEFORE UPDATE ON public.story_decks
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

-- Written and read only through the editor routines (fc_stories_set_story_decks, fc_stories_get_story_editor).
ALTER TABLE public.story_decks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.story_decks FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.story_decks IS 'A published curated deck linked to a learnable story; its cards become the story''s deck-sourced marked words (STY-55, STY-56).';
COMMENT ON COLUMN public.story_decks."position" IS 'Order of the link (1 first): when two linked decks have the same front, the card of the earlier deck wins.';
