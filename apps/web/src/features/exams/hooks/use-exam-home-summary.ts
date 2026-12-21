import { useMemo } from 'react'

import type { ExamBackend } from '../data/exam-backend'
import type { ExamHomeSummary } from '../data/exam-catalogue'
import { useExamRead } from './use-exam-read'

export type ExamHomeState = { status: 'loading' } | { status: 'unavailable' } | { status: 'ready'; summary: ExamHomeSummary }

const readSummary = (backend: ExamBackend) => backend.readHomeSummary()

export function useExamHomeSummary(): ExamHomeState {
  const { state } = useExamRead(readSummary, 'the exam summary for the home page')
  return useMemo((): ExamHomeState => {
    if (state.status === 'loading') return { status: 'loading' }
    return state.status === 'error' ? { status: 'unavailable' } : { status: 'ready', summary: state.value }
  }, [state])
}
