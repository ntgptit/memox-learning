import { useMemo, useState } from 'react'

import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { listMyRemediations } from '../data/exam-class-heatmap'

import { recentFirst } from '../domain/format-order'
import { activeExamTarget, computeExamReadiness } from '../domain/readiness'
import { readHub } from '../hooks/use-exam-hub-warm'
import { useExamRead } from '../hooks/use-exam-read'
import { useExamTargets } from '../hooks/use-exam-targets'
import { useLocalDayKey } from '../hooks/use-local-day-key'
import { useMistakeVault } from '../hooks/use-mistake-vault'
import { ExamHubView } from '../ui/exam-hub-view'

import { buildHubGroups, hubStageOf, readinessFormatOf, scaleLevelsOf } from './exam-hub-model'

const HUB_ROWS = 4

export function ExamHubScreen() {
  const online = useOnlineStatus()
  const { state, reload } = useExamRead(readHub, 'the exam hub')
  const vault = useMistakeVault()
  const examTargets = useExamTargets()
  const remediationsRead = useServerRead(listMyRemediations, 'my exam remediations', online)
  const remediations = remediationsRead.state.status === 'ready' ? remediationsRead.state.value : []
  const [now] = useState(() => Date.now())
  const todayKey = useLocalDayKey()
  const data = state.status === 'ready' ? state.value : null
  const [shownRecent, setShownRecent] = useState<string | null | undefined>(undefined)
  if (shownRecent === undefined && data !== null) setShownRecent(data.recentFormatId)
  const recentFormatId = shownRecent ?? null
  const exams = useMemo(() => recentFirst(data?.exams ?? [], recentFormatId, (entry) => entry.formatId), [data, recentFormatId])
  const groups = useMemo(() => buildHubGroups(exams, HUB_ROWS), [exams])
  const stage = useMemo(() => hubStageOf(data?.open ?? [], exams, now), [data, exams, now])

  const formats = useMemo(() => recentFirst(data?.formats ?? [], recentFormatId, (format) => format.id), [data, recentFormatId])
  const activeTarget = useMemo(() => activeExamTarget(examTargets.targets, formats.map((format) => format.id)), [examTargets.targets, formats])
  const readinessFormat = readinessFormatOf(formats, activeTarget, examTargets.status)
  const scaleLevels = useMemo(() => scaleLevelsOf(data?.readiness ?? {}), [data])
  const readiness = useMemo(() => {
    if (activeTarget === null || data === null) return null
    const found = data.readiness[activeTarget.formatId]
    return computeExamReadiness(activeTarget, found?.attempts ?? [], found?.levelBands ?? [], found?.weakGroups ?? [], todayKey)
  }, [activeTarget, data, todayKey])

  return (
    <ExamHubView
      status={state.status}
      online={online}
      onRetry={reload}
      formats={formats}
      stage={stage}
      tests={groups.tests}
      practices={groups.practices}
      closedCount={data?.closedCount ?? 0}
      mistakeSummary={vault.status === 'ready' ? { dueCount: vault.summary.dueCount, total: vault.summary.total } : undefined}
      remediations={remediations}
      readinessFormat={readinessFormat}
      readinessTarget={activeTarget}
      targets={examTargets.targets}
      scaleLevels={scaleLevels}
      readiness={readiness}
      onSaveTarget={examTargets.save}
      onClearTarget={examTargets.remove}
    />
  )
}
