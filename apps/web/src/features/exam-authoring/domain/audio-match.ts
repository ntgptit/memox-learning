import type { AuthoringGroup, MediaRef } from './exam-authoring'
import { numbersInName, type Matching } from './image-match'

export interface AudioSlot {
  key: string
  groupId: string
  label: string
  firstQuestion: number
  current: MediaRef | null
  startMs: number | null
  questionId: string | null
}

export function audioSlotsOf(groups: readonly AuthoringGroup[]): AudioSlot[] {
  return groups.flatMap((group) =>
    group.template === undefined || group.template === null || !group.template.hasTranscript
      ? []
      : [{ key: group.id, groupId: group.id, label: group.template.label, firstQuestion: group.questions[0]?.number ?? group.firstNumber, current: group.media, startMs: group.audioStartMs, questionId: null }],
  )
}

export function questionAudioSlotsOf(groups: readonly AuthoringGroup[]): AudioSlot[] {
  return groups.flatMap((group) =>
    group.template === undefined || group.template === null || !group.template.hasTranscript
      ? []
      : group.questions.map((question) => ({ key: question.id, groupId: group.id, label: String(question.number), firstQuestion: question.number, current: question.media?.kind === 'audio' ? question.media : null, startMs: null, questionId: question.id })),
  )
}

export function matchAudioByName(slots: readonly AudioSlot[], matching: Matching, names: readonly string[], from: number): Matching {
  const bySlot: Record<string, number> = { ...matching.bySlot }
  names.forEach((name, offset) => {
    const [first] = numbersInName(name)
    const slot = first === undefined ? undefined : slots.find((one) => one.firstQuestion === first && bySlot[one.key] === undefined)
    if (slot !== undefined) bySlot[slot.key] = from + offset
  })
  const used = new Set(Object.values(bySlot))
  return { bySlot, unmatched: Array.from({ length: from + names.length }, (_, index) => index).filter((index) => !used.has(index)) }
}

export function audioChanges(slots: readonly AudioSlot[], matching: Matching): { slot: AudioSlot; file: number; replaces: boolean }[] {
  return slots.flatMap((slot) => {
    const file = matching.bySlot[slot.key]
    return file === undefined ? [] : [{ slot, file, replaces: slot.current !== null }]
  })
}
