import { useCallback, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { readExamReport } from '../data/exam-report-admin'
import { useExam } from '../hooks/use-exam'
import { ExamReportView } from '../ui/exam-report-view'

export function ExamReportScreen({ examId }: { examId: string }) {
  const online = useOnlineStatus()
  const { state: exam } = useExam(examId)
  const read = useCallback((client: SupabaseClient) => readExamReport(client, examId), [examId])
  const { state: report, reload } = useServerRead(read, 'the exam report')
  const [versionId, setVersionId] = useState<string | null>(null)
  const [hardOnly, setHardOnly] = useState(false)
  const status = report.status === 'error' ? (online ? 'error' : 'offline') : report.status
  return (
    <ExamReportView
      status={status}
      examId={examId}
      title={exam.status === 'ready' ? exam.exam.title : ''}
      reports={report.status === 'ready' ? report.value : []}
      versionId={versionId}
      onVersionChange={(next) => {
        setVersionId(next)
        setHardOnly(false)
      }}
      hardOnly={hardOnly}
      onHardOnlyChange={setHardOnly}
      onRetry={reload}
    />
  )
}
