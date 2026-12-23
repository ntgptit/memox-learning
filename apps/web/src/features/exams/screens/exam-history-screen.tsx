import { useCallback, useMemo, useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import type { ExamBackend } from '../data/exam-backend'
import type { Scope } from '../domain/exam-model'
import { defaultFormat } from '../domain/format-order'
import { useExamRead } from '../hooks/use-exam-read'
import { ExamHistoryView } from '../ui/exam-history-view'

import { openAttemptItem } from './exam-hub-model'
import { historyFigures, historyOfScope, scalesOf } from './exam-history-model'

export interface ExamHistoryScreenProps {
  formatId: string | null
  onFormatChange: (formatId: string) => void
}

export function ExamHistoryScreen({ formatId, onFormatChange }: ExamHistoryScreenProps) {
  const online = useOnlineStatus()
  const read = useCallback(
    async (backend: ExamBackend) => {
      const [formats, recentFormatId] = await Promise.all([backend.listFormats(), backend.readRecentFormat?.() ?? null])
      const chosen = defaultFormat(formats, formatId, recentFormatId)
      if (chosen === null) return { formats, chosen: null, rows: [], scales: new Map<string, string>() }
      const [rows, progress] = await Promise.all([backend.listMyAttempts({ formatId: chosen.id }), backend.getProgress(chosen.id)])
      return { formats, chosen: chosen.id, rows, scales: scalesOf(progress) }
    },
    [formatId],
  )
  const { state, reload } = useExamRead(read, 'the exam history')
  const [scope, setScope] = useState<Scope>('full')
  const [now] = useState(() => Date.now())
  const data = state.status === 'ready' ? state.value : null
  const view = useMemo(() => {
    const split = historyOfScope(data?.rows ?? [], scope)
    return { closed: split.closed, running: split.running.map((row) => openAttemptItem(row, now)), figures: historyFigures(split.closed, data?.scales) }
  }, [data, scope, now])
  return (
    <ExamHistoryView
      status={state.status}
      online={online}
      onRetry={reload}
      formats={data?.formats ?? []}
      formatId={data?.chosen ?? null}
      onFormatChange={onFormatChange}
      scope={scope}
      onScopeChange={setScope}
      closed={view.closed}
      running={view.running}
      figures={view.figures}
    />
  )
}
