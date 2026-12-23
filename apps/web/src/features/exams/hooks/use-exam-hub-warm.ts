import { useEffect } from 'react'

import { warmRemoteRead } from '@/shared/hooks/remote-read-cache'

import type { ExamBackend } from '../data/exam-backend'
import { useExamBackend } from './use-exam-backend'

export async function readHub(backend: ExamBackend) {
  const [formats, open, summary, recentFormatId] = await Promise.all([backend.listFormats(), backend.listMyAttempts({ state: 'open' }), backend.readHomeSummary(), backend.readRecentFormat?.() ?? null])
  const exams = await Promise.all(formats.map(async (format) => ({ formatId: format.id, exams: format.examCount === 0 ? [] : await backend.listPublished(format.id) })))
  const readiness = (await backend.readReadiness?.(formats.map((format) => format.id))) ?? {}
  return { formats, open, exams, closedCount: summary.closedAttemptCount, readiness, recentFormatId }
}

export function useWarmExamHub(enabled: boolean): void {
  const backend = useExamBackend()
  useEffect(() => {
    if (backend === null || !enabled) return
    void warmRemoteRead(backend, readHub)
  }, [backend, enabled])
}
