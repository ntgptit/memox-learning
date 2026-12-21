import { useState } from 'react'

import type { MessageId } from '@/l10n/messages'

import type { AssignmentAttempt } from '../data/exam-backend'
import { settingsOf, type StartDraft } from '../domain/start-settings'
import { ASSIGNMENT_NOT_OPEN, ExamRuleError } from '../data/exam-local-store'
import type { ExamDownload } from '../hooks/use-exam-download'
import type { SaveExamPreference } from '../hooks/use-exam-preferences'
import { useExamBackend } from '../hooks/use-exam-backend'

import type { StartChoice } from './exam-detail-model'

export function rememberStartDraft(save: SaveExamPreference, draft: StartDraft): void {
  if (draft.mode !== null) save('exam.start.mode', draft.mode)
  if (draft.mode === 'mock') {
    save('exam.strict_audio', draft.strictAudio)
  } else {
    save('exam.practice.timed', draft.timed)
    if (draft.timed) save('exam.practice.auto_submit', draft.autoSubmit)
    save('exam.practice.check_each', draft.checkEach)
  }
  save('exam.auto_advance', draft.autoAdvance)
}

export interface ExamStartFlow {
  request: (choice: StartChoice | null) => void
  startOpen: boolean
  setStartOpen: (open: boolean) => void
  downloadOpen: boolean
  setDownloadOpen: (open: boolean) => void
  softLimitBytes: number | null
  dismissSoftLimit: () => void
  confirmSoftLimit: () => void
  initial: StartChoice | null
  fetch: (keep: boolean) => void
  start: (draft: StartDraft, choice: StartChoice) => void
  pending: boolean
  error: MessageId | null
}

export function useExamStart(
  versionId: string | null,
  download: ExamDownload,
  assignment: AssignmentAttempt | undefined,
  onStarted: (attemptId: string) => void,
  remember: (draft: StartDraft) => void,
): ExamStartFlow {
  const backend = useExamBackend()
  const [startOpen, setStartOpen] = useState(false)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [softLimitBytes, setSoftLimitBytes] = useState<number | null>(null)
  const [initial, setInitial] = useState<StartChoice | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<MessageId | null>(null)

  const openStart = () => {
    setError(null)
    setStartOpen(true)
  }

  const runFetch = (keep: boolean) => {
    void download.fetch(keep).then((ready) => {
      if (ready) openStart()
    })
  }

  return {
    request: (choice) => {
      setInitial(choice)
      if (download.state.status === 'onDevice') openStart()
      else setDownloadOpen(true)
    },
    startOpen,
    setStartOpen,
    downloadOpen,
    setDownloadOpen,
    softLimitBytes,
    dismissSoftLimit: () => setSoftLimitBytes(null),
    confirmSoftLimit: () => {
      setSoftLimitBytes(null)
      runFetch(true)
    },
    initial,
    fetch: (keep) => {
      setDownloadOpen(false)
      if (!keep) {
        runFetch(false)
        return
      }
      void download.checkSoftLimit().then(
        (budget) => {
          if (budget.exceedsSoftLimit) setSoftLimitBytes(budget.usedBytes)
          else runFetch(true)
        },
        () => runFetch(true),
      )
    },
    start: (draft, choice) => {
      if (backend === null || versionId === null || pending) return
      setPending(true)
      setError(null)
      remember(draft)
      backend
        .startAttempt(versionId, choice.mode, choice.skill, assignment, settingsOf(draft))
        .then(
          (payload) => {
            setStartOpen(false)
            onStarted(payload.attempt.id)
          },
          (reason: unknown) => setError(reason instanceof ExamRuleError && reason.code === ASSIGNMENT_NOT_OPEN ? 'exam.assignment.notOpenToast' : 'exam.start.failed'),
        )
        .finally(() => setPending(false))
    },
    pending,
    error,
  }
}
