import { useMemo, useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import type { ExamBackend } from '../data/exam-backend'
import { useExamBackend } from '../hooks/use-exam-backend'
import { useExamList } from '../hooks/use-exam-read'
import { ExamOpenView } from '../ui/exam-open-view'

import { openAttemptItem } from './exam-hub-model'

const readOpen = (backend: ExamBackend) => backend.listMyAttempts({ state: 'open' })

export function ExamOpenScreen() {
  const online = useOnlineStatus()
  const backend = useExamBackend()
  const { state, reload } = useExamList(readOpen)
  const [now] = useState(() => Date.now())
  const attempts = useMemo(() => (state.status === 'ready' ? state.rows.map((row) => openAttemptItem(row, now)) : []), [state, now])
  return (
    <ExamOpenView
      status={state.status}
      online={online}
      onRetry={reload}
      attempts={attempts}
      onDiscard={async (attemptId) => {
        if (backend === null) throw new Error('the exam backend is not ready')
        await backend.discardAttempt(attemptId)
        if (backend.watch === undefined) reload()
      }}
    />
  )
}
