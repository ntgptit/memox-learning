import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import { assignClassRemediation, getClassWeakSpots, type ClassExamVersion, type ClassWeakSpots, type RemediationDraft } from '../data/exam-class-heatmap'
import { heatmapCells, pickRemediationRefs, summarizeClassHeatmap, type ClassHeatmapSummary, type HeatmapCell, type RemediationPick } from '../domain/class-heatmap'

export interface ClassHeatmap {
  status: 'loading' | 'error' | 'ready'
  weakSpots: ClassWeakSpots | null
  versions: readonly ClassExamVersion[]
  cells: readonly HeatmapCell[]
  summary: ClassHeatmapSummary | null
  suggestion: RemediationPick | null
  assigning: boolean
  failed: boolean
  assign: (draft: Omit<RemediationDraft, 'classId'>) => Promise<string | null>
  reload: () => void
}

const NO_CELLS: readonly HeatmapCell[] = []
const NO_VERSIONS: readonly ClassExamVersion[] = []

export function useClassHeatmap(classId: string | null, versionId: string | null = null): ClassHeatmap {
  const read = useCallback(
    (client: SupabaseClient): Promise<ClassWeakSpots | null> => (classId === null ? Promise.resolve(null) : getClassWeakSpots(client, classId, versionId)),
    [classId, versionId],
  )
  const loaded = useServerRead(read, 'the class weak spots', classId !== null)
  const [assigning, setAssigning] = useState(false)
  const [failed, setFailed] = useState(false)

  const latest = loaded.state.status === 'ready' ? loaded.state.value : null
  const ofClass = classId !== null && latest !== null && latest.classId === classId ? latest : null
  const weakSpots = ofClass !== null && ofClass.versionId === versionId ? ofClass : null
  const [remembered, setRemembered] = useState<{ classId: string; versions: readonly ClassExamVersion[] } | null>(null)
  if (ofClass !== null && (remembered?.classId !== ofClass.classId || remembered.versions !== ofClass.versions)) setRemembered({ classId: ofClass.classId, versions: ofClass.versions })
  const versions = ofClass?.versions ?? (remembered !== null && remembered.classId === classId ? remembered.versions : NO_VERSIONS)
  const cells = useMemo(() => (weakSpots === null ? NO_CELLS : heatmapCells(weakSpots.questions)), [weakSpots])
  const summary = useMemo(() => (weakSpots === null ? null : summarizeClassHeatmap(weakSpots.questions)), [weakSpots])
  const suggestion = useMemo(() => (weakSpots === null ? null : pickRemediationRefs(weakSpots.questions, { versionId })), [weakSpots, versionId])
  const reload = loaded.reload

  const assign = useCallback(
    async (draft: Omit<RemediationDraft, 'classId'>): Promise<string | null> => {
      const client = getSupabaseClient()
      if (classId === null || client === null) return null
      setAssigning(true)
      setFailed(false)
      try {
        const id = await assignClassRemediation(client, { ...draft, classId })
        reload()
        return id
      } catch {
        setFailed(true)
        return null
      } finally {
        setAssigning(false)
      }
    },
    [classId, reload],
  )

  return {
    status: classId === null ? 'loading' : weakSpots !== null ? 'ready' : loaded.state.status === 'error' ? 'error' : 'loading',
    weakSpots,
    versions,
    cells,
    summary,
    suggestion,
    assigning,
    failed,
    assign,
    reload,
  }
}
