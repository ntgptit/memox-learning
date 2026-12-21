import { createFileRoute } from '@tanstack/react-router'

import { ExamOpenScreen } from '@/features/exams/screens/exam-open-screen'

export const Route = createFileRoute('/_app/exams/open')({
  staticData: { nav: 'exams', title: 'exam.hub.open' },
  component: ExamOpenScreen,
})
