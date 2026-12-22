import { useState } from 'react'

import type { MessageId } from '@/l10n/messages'

import type { AssignmentAttempt } from '../data/exam-backend'
import { settingsOf, type StartDraft } from '../domain/start-settings'
import { ASSIGNMENT_NOT_OPEN, ExamRuleError } from '../data/exam-local-store'
import type { ExamDownload } from '../hooks/use-exam-download'
import type { SaveExamPreference } from '../hooks/use-exam-preferences'
import { pruneAttemptAnnotations } from '../hooks/use-exam-annotations'
import { useExamBackend } from '../hooks/use-exam-backend'
import type { ExamRunningDialogProps } from '../ui/exam-running-dialog'

import type { StartChoice } from './exam-detail-model'

export function rememberStartDraft(save: SaveExamPreference, draft: StartDraft): void {
  if (draft.mode !== null) save('exam.start.mode', draft.mode)
  if (draft.mode !== 'mock') {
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
  running: Omit<ExamRunningDialogProps, 'error'> & { error: MessageId | null }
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
  const [running, setRunning] = useState<{ attemptId: string; draft: StartDraft; choice: StartChoice } | null>(null)
  const [restartError, setRestartError] = useState<MessageId | null>(null)

  const openStart = () => {
    setError(null)
    setStartOpen(true)
  }

  const runFetch = (keep: boolean) => {
    void download.fetch(keep).then((ready) => {
      if (ready) openStart()
    })
  }

  const open = (attemptId: string) => {
    setRunning(null)
    setStartOpen(false)
    onStarted(attemptId)
  }

  const begin = async (draft: StartDraft, choice: StartChoice, dropped: string | null) => {
    if (backend === null || versionId === null || pending) return
    setPending(true)
    setError(null)
    setRestartError(null)
    try {
      if (dropped !== null) {
        try {
          await backend.discardAttempt(dropped)
        } catch {
          setRestartError('exam.running.restartFailed')
          return
        }
        pruneAttemptAnnotations(dropped)
        setRunning(null)
      }
      const payload = await backend.startAttempt(versionId, choice.mode, choice.skill, assignment, settingsOf(draft))
      if (payload.resumed === true) setRunning({ attemptId: payload.attempt.id, draft, choice })
      else open(payload.attempt.id)
    } catch (reason: unknown) {
      setError(reason instanceof ExamRuleError && reason.code === ASSIGNMENT_NOT_OPEN ? 'exam.assignment.notOpenToast' : 'exam.start.failed')
    } finally {
      setPending(false)
    }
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
      remember(draft)
      void begin(draft, choice, null)
    },
    running: {
      open: running !== null,
      canRestart: assignment === undefined,
      pending,
      error: restartError,
      onCancel: () => {
        setRunning(null)
        setRestartError(null)
      },
      onResume: () => running !== null && open(running.attemptId),
      onRestart: () => {
        if (running !== null) void begin(running.draft, running.choice, running.attemptId)
      },
    },
    pending,
    error,
  }
}
