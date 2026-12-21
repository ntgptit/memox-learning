-- The ordered translation languages of a story (WBS 25.1; docs/product/features/stories-multilingual.md STY-70, STY-71).
-- Rollback plan: alter publication powersync drop table public.story_translation_languages (after the sync config stops selecting it),
-- then drop table public.story_translation_languages (nothing references it).
CREATE TABLE public.story_translation_languages (
    story_id uuid NOT NULL,
    language_id smallint NOT NULL,
    "position" integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_translation_languages_pkey PRIMARY KEY (story_id, language_id),
    CONSTRAINT story_translation_languages_story_id_position_key UNIQUE (story_id, "position"),
    CONSTRAINT story_translation_languages_position_check CHECK ("position" >= 1),
    CONSTRAINT story_translation_languages_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE,
    CONSTRAINT story_translation_languages_language_id_fkey FOREIGN KEY (language_id) REFERENCES public.languages (id)
);

CREATE INDEX idx_story_translation_languages__language_id ON public.story_translation_languages USING btree (language_id);

CREATE TRIGGER trg_story_translation_languages__before_update BEFORE UPDATE ON public.story_translation_languages
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

-- Written only by fc_stories_save_story; learners read the languages of published stories, as they read the story's tags.
ALTER TABLE public.story_translation_languages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.story_translation_languages FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.story_translation_languages TO authenticated;
CREATE POLICY story_translation_languages__select__published ON public.story_translation_languages FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.stories s WHERE s.id = story_id AND s.status = 'published' AND s.deleted_at IS NULL));

COMMENT ON TABLE public.story_translation_languages IS 'The languages a story is translated into, in order; position 1 is the main language (STY-70, STY-71). A plain story may have none; a learnable story has at least one.';
COMMENT ON COLUMN public.story_translation_languages."position" IS '1-based order chosen by the editor; the first is the fallback when the reader''s language is not in the list.';

alter publication powersync add table public.story_translation_languages;

-- The PowerSync replication role reads every table of the publication (see 20261207160000_add_powersync_select_grants.sql).
do $$
declare
  v_role name;
begin
  for v_role in select r.rolname from pg_roles r where r.rolname like 'powersync\_%' loop
    execute format('grant select on table public.story_translation_languages to %I', v_role);
  end loop;
end;
$$;
