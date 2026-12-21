import { useCallback, useMemo, useState } from 'react'

import { listGroupTemplates, listTemplateFrames } from '../data/exam-templates'
import type { AuthoringSkill, ExamKind, MediaRef } from '../domain/exam-authoring'
import { audioModeFor, editionsOf, frameFor, levelsOf, matchFilesByFirstQuestion, skillsOf, unmatched, withoutFile, type AudioMatch } from '../domain/exam-templates'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

export function useNewExamFlow() {
  const { state: frames, reload: reloadFrames } = useServerRead(listTemplateFrames, 'the exam frames')
  const [chosenLevel, setLevel] = useState<string | null>(null)
  const [chosenSkill, setSkill] = useState<AuthoringSkill>('listening')
  const [chosenEdition, setEdition] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<ExamKind | null>(null)
  const [files, setFiles] = useState<MediaRef[]>([])
  const [match, setMatch] = useState<AudioMatch>({})

  const list = useMemo(() => (frames.status === 'ready' ? frames.value : []), [frames])
  const levels = useMemo(() => levelsOf(list), [list])
  const level = chosenLevel !== null && levels.some((one) => one.code === chosenLevel) ? chosenLevel : (levels.at(-1)?.code ?? '')
  const skills = skillsOf(list, level)
  const frame = frameFor(list, level, chosenSkill, chosenEdition)
  const skill = frame?.skill ?? chosenSkill
  const editions = editionsOf(list, level, skill)
  const edition = frame?.edition ?? null

  const readGroups = useCallback((client: Parameters<typeof listGroupTemplates>[0]) => (frame === undefined ? Promise.resolve([]) : listGroupTemplates(client, frame.blueprintId)), [frame])
  const { state: groups, reload: reloadGroups } = useServerRead(readGroups, 'the template groups', frame !== undefined)
  const labels = groups.status === 'ready' ? groups.value.map((group) => group.label) : []
  const status: 'loading' | 'error' | 'ready' = frames.status === 'error' || (frame !== undefined && groups.status === 'error')
    ? 'error'
    : frames.status === 'loading' || (frame !== undefined && groups.status === 'loading')
      ? 'loading'
      : 'ready'
  const reload = useCallback(() => {
    reloadFrames()
    reloadGroups()
  }, [reloadFrames, reloadGroups])

  return {
    frames, status, reload, levels, skills, level, skill, editions, edition, frame, groups, labels,
    setLevel, setSkill, setEdition, title, setTitle, kind, setKind, files, match,
    audioMode: audioModeFor(skill, files.length),
    unmatched: unmatched(labels, match, files.length),
    addFiles: (added: MediaRef[]) => {
      const first = groups.status === 'ready' ? groups.value : []
      setMatch((current) => matchFilesByFirstQuestion(first, current, added.map((one) => one.name), files.length))
      setFiles((current) => [...current, ...added])
    },
    removeFile: (index: number) => {
      setFiles((current) => current.filter((_, at) => at !== index))
      setMatch((current) => withoutFile(current, index))
    },
    matchGroup: (label: string, index: number) => setMatch((current) => ({ ...current, [label]: index })),
    ready: frame !== undefined && groups.status === 'ready' && title.trim() !== '' && kind !== null,
    touched: title.trim() !== '' || files.length > 0,
  }
}

export type NewExamFlowState = ReturnType<typeof useNewExamFlow>
