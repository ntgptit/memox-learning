import { createFileRoute } from '@tanstack/react-router'

import { AdminCommentModerationScreen } from '@/features/stories/screens/admin-comment-moderation-screen'

export const Route = createFileRoute('/_admin/admin/stories/comments')({
  component: AdminCommentModerationScreen,
})
