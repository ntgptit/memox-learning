import { createFileRoute } from '@tanstack/react-router'

import { ExamMistakesScreen } from '@/features/exams/screens/exam-mistakes-screen'

export const Route = createFileRoute('/_app/exams/mistakes')({
  staticData: { nav: 'exams', title: 'exam.mistakes.title' },
  component: ExamMistakesScreen,
})
