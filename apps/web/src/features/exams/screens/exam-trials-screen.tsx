import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo, useState } from 'react'

import { useExam } from '@/features/exam-authoring'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import { listTrials, startTrial } from '../data/exam-trials'
import { modeOfKind } from '../domain/exam-model'
import { useExamRoutes } from '../hooks/use-exam-routes'
import { ExamTrialsView, type TrialItem } from '../ui/exam-trials-view'

import type { StartChoice } from './exam-detail-model'

export interface ExamTrialsScreenProps {
  examId: string
  back: ReturnType<ReturnType<typeof useExamRoutes>['exam']>
  onStarted: (attemptId: string) => void
}

export function ExamTrialsScreen({ examId, back, onStarted }: ExamTrialsScreenProps) {
  const t = useT()
  const online = useOnlineStatus()
  const routes = useExamRoutes()
  const { state: exam, reload: reloadExam } = useExam(examId)
  const readTrials = useCallback((client: SupabaseClient) => listTrials(client, examId), [examId])
  const { state: trials, reload: reloadTrials } = useServerRead(readTrials, 'the trials')
  const [open, setOpen] = useState(false)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)

  const detail = exam.status === 'ready' ? exam.exam : null
  const choices = useMemo<StartChoice[]>(() => {
    if (detail === null) return []
    const mode = modeOfKind(detail.kind)
    const sections = detail.check.sections.flatMap((section) => (section.actualCount > 0 && (section.skill === 'listening' || section.skill === 'reading') ? [{ ...section, skill: section.skill }] : []))
    if (mode === 'practice') return sections.map((section) => ({ mode, skill: section.skill, questions: section.actualCount, seconds: section.durationSeconds, points: section.maxScore }))
    if (sections.length === 0) return []
    return [{ mode, skill: null, questions: sections.reduce((sum, section) => sum + section.actualCount, 0), seconds: sections.reduce((sum, section) => sum + section.durationSeconds, 0), points: sections.reduce((sum, section) => sum + section.maxScore, 0) }]
  }, [detail])

  const items = useMemo<TrialItem[]>(() => {
    if (trials.status !== 'ready') return []
    const count = trials.value.length
    return trials.value.map((row, index) => ({
      attemptId: row.attemptId,
      number: count - index,
      mode: row.mode,
      skill: row.skill,
      running: row.status === 'in_progress',
      onDraft: row.onDraft,
      version: row.version,
      startedAt: row.startedAt,
      durationMs: row.durationMs,
      score: row.totalScore === null || row.maxScore === null ? null : { value: row.totalScore, max: row.maxScore },
      link: row.status === 'in_progress' ? routes.attempt(row.attemptId) : routes.result(row.attemptId),
    }))
  }, [trials, routes])

  const start = (choice: StartChoice) => {
    const client = getSupabaseClient()
    if (client === null) return
    setStarting(true)
    setStartError(null)
    startTrial(client, examId, choice.mode, choice.skill)
      .then(
        (payload) => {
          setOpen(false)
          onStarted(payload.attempt.id)
        },
        () => setStartError(t('exam.trial.failed')),
      )
      .finally(() => setStarting(false))
  }

  return (
    <ExamTrialsView
      status={exam.status}
      online={online}
      onRetry={() => {
        reloadExam()
        reloadTrials()
      }}
      title={detail?.title ?? ''}
      back={back}
      listFailed={trials.status === 'error'}
      trials={items}
      canStart={choices.length > 0}
      onStartRequest={() => setOpen(true)}
      starting={starting}
      startError={open ? null : startError}
      startDialog={{ open, onOpenChange: setOpen, choices, initial: choices[0] ?? null, onStart: start, pending: starting, error: open ? startError : null }}
    />
  )
}
