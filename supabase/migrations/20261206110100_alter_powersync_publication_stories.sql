-- Story tables join the publication PowerSync reads (stories.md section 7; streams global_story_catalogue, story_content, user_stories).
-- Rollback plan: alter publication powersync drop table public.stories, public.story_tags, public.story_chapters, public.story_paragraphs,
-- public.user_story_library, public.user_story_progress (after the sync config stops selecting them).
alter publication powersync add table public.stories, public.story_tags, public.story_chapters, public.story_paragraphs,
  public.user_story_library, public.user_story_progress;
