-- Add the "story" category to notifications (story.comment_hidden, stories.md STY-38; story.new_chapter and story.comment_reply in WBS 21.14).
-- Rollback plan: delete the story rows, then restore the constraint without 'story'.
ALTER TABLE public.notifications DROP CONSTRAINT notifications_category_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_category_check
    CHECK (category = ANY (ARRAY['class'::text, 'org'::text, 'exam'::text, 'wallet'::text, 'study'::text, 'admin'::text, 'support'::text, 'story'::text]));
