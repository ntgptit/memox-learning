import { useCallback, useMemo, useState } from 'react'

import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import type { ExamBackend } from '../data/exam-backend'
import type { ExamKind, Skill } from '../domain/exam-model'
import { examsOfSkill, skillFilterOptions } from '../domain/exam-skill-filter'
import { useExamRead } from '../hooks/use-exam-read'
import { useRememberExamFormat } from '../hooks/use-remember-exam-format'
import { ExamListView } from '../ui/exam-list-view'

export interface ExamListScreenProps {
  formatId: string
  kind: ExamKind
  onKindChange: (kind: ExamKind) => void
}

export function ExamListScreen({ formatId, kind, onKindChange }: ExamListScreenProps) {
  const online = useOnlineStatus()
  const read = useCallback(async (backend: ExamBackend) => {
    const formats = await backend.listFormats()
    const format = formats.find((candidate) => candidate.id === formatId) ?? null
    return { format, exams: format === null ? [] : await backend.listPublished(formatId) }
  }, [formatId])
  const { state, reload } = useExamRead(read, 'the exams of a format')
  const [filter, setFilter] = useState<{ kind: ExamKind; skill: Skill | null }>({ kind, skill: null })
  const skill = filter.kind === kind ? filter.skill : null

  const data = state.status === 'ready' ? state.value : null
  useFrameTitle(data?.format?.name)
  useRememberExamFormat(data?.format == null ? null : { formatId: data.format.id })
  const view = useMemo(() => {
    const all = data?.exams ?? []
    const ofKind = all.filter((exam) => exam.kind === kind)
    return {
      kindCounts: { test: all.filter((exam) => exam.kind === 'test').length, practice: all.filter((exam) => exam.kind === 'practice').length },
      skillOptions: skillFilterOptions(ofKind, data?.format?.skills ?? []),
      exams: examsOfSkill(ofKind, skill),
    }
  }, [data, kind, skill])

  return (
    <ExamListView
      status={state.status}
      online={online}
      onRetry={reload}
      format={data?.format ?? null}
      exams={view.exams}
      kindCounts={view.kindCounts}
      kind={kind}
      onKindChange={onKindChange}
      skillOptions={view.skillOptions}
      skill={skill}
      onSkillChange={(next) => setFilter({ kind, skill: next })}
    />
  )
}
