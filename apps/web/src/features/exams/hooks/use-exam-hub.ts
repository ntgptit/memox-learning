import type { ExamBackend } from '../data/exam-backend'
import type { AttemptRow, ExamFormat } from '../data/exam-catalogue'
import type { ExamReadStatus } from '../ui/exam-ui'
import { useExamHref } from './use-exam-href'
import { useExamList } from './use-exam-read'

const listFormats = (backend: ExamBackend) => backend.listFormats()
const readOpenAttempts = (backend: ExamBackend) => backend.listMyAttempts({ state: 'open', limit: 3 })

export interface ExamHubLinks {
  history: string
  allOpen: string
  attempt: (attemptId: string) => string
  format: (formatId: string) => string
}

export interface ExamHubData {
  status: ExamReadStatus
  formats: readonly ExamFormat[]
  open: readonly AttemptRow[]
  onRetry: () => void
  links: ExamHubLinks
}

export function useExamHub(): ExamHubData {
  const formats = useExamList(listFormats)
  const open = useExamList(readOpenAttempts)
  const links = useExamHubLinks()
  return {
    status: formats.state.status,
    formats: formats.state.status === 'ready' ? formats.state.rows : [],
    open: open.state.status === 'ready' ? open.state.rows : [],
    onRetry: formats.reload,
    links,
  }
}

export function useExamHubLinks(): ExamHubLinks {
  const hrefOf = useExamHref()
  return {
    history: hrefOf({ to: '/exams/history' }),
    allOpen: hrefOf({ to: '/exams/open' }),
    attempt: (attemptId) => hrefOf({ to: '/exams/attempts/$attemptId', params: { attemptId } }),
    format: (formatId) => hrefOf({ to: '/exams/formats/$formatId', params: { formatId } }),
  }
}
