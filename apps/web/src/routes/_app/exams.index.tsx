import { createFileRoute } from '@tanstack/react-router'

import { ExamHubScreen } from '@/features/exams/screens/exam-hub-screen'

export const Route = createFileRoute('/_app/exams/')({
  staticData: { nav: 'exams' },
  component: ExamHubScreen,
})
