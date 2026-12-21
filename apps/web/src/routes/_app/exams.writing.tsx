import { createFileRoute } from '@tanstack/react-router'

import { ExamWritingScreen } from '@/features/exams/screens/exam-writing-screen'

export const Route = createFileRoute('/_app/exams/writing')({
  staticData: { nav: 'exams', title: 'exam.writing.title' },
  component: ExamWritingPage,
})

function ExamWritingPage() {
  return <ExamWritingScreen />
}
