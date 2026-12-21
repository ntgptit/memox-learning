import { createFileRoute } from '@tanstack/react-router'

import { GroupTemplatesScreen } from '@/features/exam-authoring/screens/group-templates-screen'

export const Route = createFileRoute('/_admin/admin/exams/templates')({
  component: GroupTemplatesScreen,
})
