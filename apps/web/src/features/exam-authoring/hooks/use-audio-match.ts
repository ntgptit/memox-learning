import { useMemo, useState } from 'react'

import { audioChanges, audioSlotsOf, matchAudioByName, questionAudioSlotsOf } from '../domain/audio-match'
import { formatTimestamp, parseTimestamp, type AudioMode, type ExamAuthoring, type MediaRef } from '../domain/exam-authoring'
import { assign, withoutImageFile, type Matching } from '../domain/image-match'

export function useAudioMatch(authoring: ExamAuthoring) {
  const { exam, groups } = authoring
  const groupSlots = useMemo(() => audioSlotsOf(groups), [groups])
  const questionSlots = useMemo(() => questionAudioSlotsOf(groups), [groups])
  const [mode, setModeState] = useState<AudioMode>(exam.audioMode ?? 'single')
  const slots = mode === 'per_question' ? questionSlots : groupSlots
  const [singleFile, setSingleFile] = useState<MediaRef | null>(exam.audioMedia)
  const [files, setFiles] = useState<MediaRef[]>([])
  const [matching, setMatching] = useState<Matching>({ bySlot: {}, unmatched: [] })
  const [starts, setStarts] = useState<Record<string, string>>(() => Object.fromEntries(audioSlotsOf(groups).map((slot) => [slot.key, formatTimestamp(slot.startMs)])))

  const startOf = (key: string) => starts[key] ?? ''
  const invalidStarts = groupSlots.filter((slot) => startOf(slot.key).trim() !== '' && parseTimestamp(startOf(slot.key)) === null).map((slot) => slot.key)
  const changedStarts = groupSlots.filter((slot) => startOf(slot.key).trim() !== formatTimestamp(slot.startMs))
  const modeChanged = mode !== exam.audioMode
  const pending =
    mode === 'single'
      ? (modeChanged || singleFile?.id !== exam.audioMedia?.id ? 1 : 0) + changedStarts.length
      : (modeChanged ? 1 : 0) + audioChanges(slots, matching).length

  return {
    slots, mode, singleFile, files, matching, starts, invalidStarts, changedStarts, modeChanged, pending,
    startOf,
    setSingleFile,
    setMode: (next: AudioMode) => {
      setModeState(next)
      const targets = next === 'per_question' ? questionSlots : groupSlots
      setMatching(matchAudioByName(targets, { bySlot: {}, unmatched: [] }, files.map((file) => file.name), 0))
    },
    setStart: (key: string, value: string) => setStarts((current) => ({ ...current, [key]: value })),
    add: (added: MediaRef[]) => {
      setMatching((current) => matchAudioByName(slots, current, added.map((one) => one.name), files.length))
      setFiles((current) => [...current, ...added])
    },
    remove: (index: number) => {
      setMatching((current) => withoutImageFile(current, index, files.length))
      setFiles((current) => current.filter((_, at) => at !== index))
    },
    assign: (key: string, file: number | null) => setMatching((current) => assign(current, key, file, files.length)),
  }
}

export type AudioMatchState = ReturnType<typeof useAudioMatch>
