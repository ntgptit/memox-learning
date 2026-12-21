import { createFileRoute } from '@tanstack/react-router'

import { ExamFormatsScreen } from '@/features/exam-authoring/screens/exam-formats-screen'

export const Route = createFileRoute('/_admin/admin/exams/formats')({
  component: ExamFormatsScreen,
})
