-- Add the "support" category to notifications (support.reply, support-chat.md SUP-09).
-- Rollback plan: delete the support rows, then restore the constraint without 'support'.
ALTER TABLE public.notifications DROP CONSTRAINT notifications_category_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_category_check
    CHECK (category = ANY (ARRAY['class'::text, 'org'::text, 'exam'::text, 'wallet'::text, 'study'::text, 'admin'::text, 'support'::text]));
