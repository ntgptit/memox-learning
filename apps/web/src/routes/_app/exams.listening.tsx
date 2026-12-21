import { createFileRoute } from '@tanstack/react-router'

import { ExamListeningScreen } from '@/features/exams/screens/exam-listening-screen'

export const Route = createFileRoute('/_app/exams/listening')({
  staticData: { nav: 'exams', title: 'exam.listening.title' },
  component: ExamListeningPage,
})

function ExamListeningPage() {
  return <ExamListeningScreen />
}
