import { useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { REMEDIATION_TITLE_MAX_LENGTH } from '../data/exam-class-heatmap'
import { useClassHeatmap } from '../hooks/use-class-heatmap'
import { ExamClassHeatmapView } from '../ui/exam-class-heatmap-view'

export interface ExamClassHeatmapScreenProps {
  classId: string
}

export function ExamClassHeatmapScreen({ classId }: ExamClassHeatmapScreenProps) {
  const online = useOnlineStatus()
  const [versionId, setVersionId] = useState<string | null>(null)
  const heatmap = useClassHeatmap(classId, versionId)

  return (
    <ExamClassHeatmapView
      classId={classId}
      status={heatmap.status}
      online={online}
      versionId={versionId}
      versions={heatmap.versions}
      onVersionChange={setVersionId}
      cells={heatmap.cells}
      summary={heatmap.summary}
      suggestion={heatmap.suggestion}
      studentsNeedingHelp={heatmap.weakSpots?.studentsNeedingHelp ?? []}
      remediations={heatmap.weakSpots?.remediations ?? []}
      assigning={heatmap.assigning}
      failed={heatmap.failed}
      maxTitleLength={REMEDIATION_TITLE_MAX_LENGTH}
      onAssign={heatmap.assign}
      onRetry={heatmap.reload}
    />
  )
}
