import { createFileRoute } from '@tanstack/react-router'

import { ExamPlacementScreen } from '@/features/exams/screens/exam-placement-screen'

export const Route = createFileRoute('/_app/exams/placement')({
  staticData: { nav: 'exams', title: 'exam.placement.title' },
  component: ExamPlacementPage,
})

function ExamPlacementPage() {
  return <ExamPlacementScreen />
}
