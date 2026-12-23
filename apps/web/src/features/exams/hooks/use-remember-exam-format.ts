import { useEffect } from 'react'

import { cachedRemoteRead, rememberRemoteRead } from '@/shared/hooks/remote-read-cache'
import { createLogger } from '@/shared/logging/logger'

import type { ExamVisit } from '../data/recent-format'
import { useExamBackend } from './use-exam-backend'
import { readHub } from './use-exam-hub-warm'

const log = createLogger('exam-recent-format')

type Hub = Awaited<ReturnType<typeof readHub>>

export function useRememberExamFormat(visit: ExamVisit | null): void {
  const backend = useExamBackend()
  const formatId = visit !== null && 'formatId' in visit ? visit.formatId : null
  const examId = visit !== null && 'examId' in visit ? visit.examId : null

  useEffect(() => {
    if (backend?.rememberFormat === undefined) return
    const target = formatId !== null ? { formatId } : examId !== null ? { examId } : null
    if (target === null) return
    backend.rememberFormat(target).then(
      (recentFormatId) => {
        const hub = cachedRemoteRead<Hub>(backend, readHub)
        if (recentFormatId !== null && hub !== undefined) rememberRemoteRead(backend, readHub, { ...hub.value, recentFormatId })
      },
      (error: unknown) => log.warn('saving the exam format used last failed', error),
    )
  }, [backend, formatId, examId])
}
