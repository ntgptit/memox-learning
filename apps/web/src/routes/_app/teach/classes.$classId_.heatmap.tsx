import { createFileRoute } from '@tanstack/react-router'

import { ExamClassHeatmapScreen } from '@/features/exams/screens/exam-class-heatmap-screen'

export const Route = createFileRoute('/_app/teach/classes/$classId_/heatmap')({
  staticData: { nav: 'classes', title: 'exam.heatmap.title' },
  component: ExamClassHeatmapPage,
})

function ExamClassHeatmapPage() {
  const { classId } = Route.useParams()
  return <ExamClassHeatmapScreen key={classId} classId={classId} />
}
