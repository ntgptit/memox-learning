import { createFileRoute } from '@tanstack/react-router'

import { ExamReportScreen } from '@/features/exam-authoring/screens/exam-report-screen'

export const Route = createFileRoute('/_admin/admin/exams/$examId/report')({
  staticData: { title: 'admin.exams.report.title' },
  component: ReportPage,
})

function ReportPage() {
  const { examId } = Route.useParams()
  return <ExamReportScreen key={examId} examId={examId} />
}
