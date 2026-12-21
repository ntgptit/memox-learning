import { createFileRoute } from '@tanstack/react-router'

import { ExamFramesScreen } from '@/features/exam-authoring/screens/exam-frames-screen'

export const Route = createFileRoute('/_admin/admin/exams/frames')({
  component: ExamFramesScreen,
})
