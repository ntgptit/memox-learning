import { questionContentAt, type AuthoringGroup, type AuthoringQuestion, type MediaRef } from './exam-authoring'

export interface ImageSlot {
  key: string
  groupId: string
  questionId: string
  questionNumber: number
  option: number | null
  current: MediaRef | null
}

export const questionKey = (number: number): string => `q${number}`
export const optionKey = (number: number, option: number): string => `q${number}o${option}`

export function imageSlotsOf(groups: readonly AuthoringGroup[]): ImageSlot[] {
  return groups.flatMap((group) => {
    if (group.template === undefined || group.template === null) return []
    return group.questions.flatMap((question: AuthoringQuestion, index) => {
      const base = { groupId: group.id, questionId: question.id, questionNumber: question.number }
      const own = group.template != null && questionContentAt(group.template, index) === 'image' ? [{ ...base, key: questionKey(question.number), option: null, current: question.media }] : []
      const options = group.optionKind === 'text' ? [] : question.options.map((option, at) => ({ ...base, key: optionKey(question.number, at + 1), option: at + 1, current: option.media }))
      return [...own, ...options]
    })
  })
}

export function numbersInName(name: string): number[] {
  return (name.replace(/\.[^.]*$/, '').match(/\d+/g) ?? []).map(Number)
}

export interface Matching {
  bySlot: Readonly<Record<string, number>>
  unmatched: readonly number[]
}

export function matchByName(slots: readonly ImageSlot[], fileNames: readonly string[]): Matching {
  const keys = new Set(slots.map((slot) => slot.key))
  const bySlot: Record<string, number> = {}
  const unmatched: number[] = []
  fileNames.forEach((name, index) => {
    const [first, second] = numbersInName(name)
    const candidates = first === undefined ? [] : [...(second === undefined ? [] : [optionKey(first, second)]), questionKey(first)]
    const key = candidates.find((candidate) => keys.has(candidate) && bySlot[candidate] === undefined)
    if (key === undefined) unmatched.push(index)
    else bySlot[key] = index
  })
  return { bySlot, unmatched }
}

export function emptySlots(slots: readonly ImageSlot[], matching: Matching): ImageSlot[] {
  return slots.filter((slot) => slot.current === null && matching.bySlot[slot.key] === undefined)
}

export function changesOf(slots: readonly ImageSlot[], matching: Matching): { slot: ImageSlot; file: number; replaces: boolean }[] {
  return slots.flatMap((slot) => {
    const file = matching.bySlot[slot.key]
    return file === undefined ? [] : [{ slot, file, replaces: slot.current !== null }]
  })
}

export function assign(matching: Matching, slotKey: string, file: number | null, fileCount: number): Matching {
  const bySlot = Object.fromEntries(Object.entries(matching.bySlot).filter(([key, at]) => key !== slotKey && at !== file))
  if (file !== null) bySlot[slotKey] = file
  const used = new Set(Object.values(bySlot))
  return { bySlot, unmatched: Array.from({ length: fileCount }, (_, index) => index).filter((index) => !used.has(index)) }
}

export function extendMatching(slots: readonly ImageSlot[], matching: Matching, names: readonly string[], from: number): Matching {
  const keys = new Set(slots.map((slot) => slot.key))
  const bySlot: Record<string, number> = { ...matching.bySlot }
  names.forEach((name, offset) => {
    const [first, second] = numbersInName(name)
    const candidates = first === undefined ? [] : [...(second === undefined ? [] : [optionKey(first, second)]), questionKey(first)]
    const key = candidates.find((candidate) => keys.has(candidate) && bySlot[candidate] === undefined)
    if (key !== undefined) bySlot[key] = from + offset
  })
  const used = new Set(Object.values(bySlot))
  return { bySlot, unmatched: Array.from({ length: from + names.length }, (_, index) => index).filter((index) => !used.has(index)) }
}

export function withoutImageFile(matching: Matching, index: number, fileCount: number): Matching {
  const bySlot = Object.fromEntries(Object.entries(matching.bySlot).filter(([, at]) => at !== index).map(([key, at]) => [key, at > index ? at - 1 : at]))
  const used = new Set(Object.values(bySlot))
  return { bySlot, unmatched: Array.from({ length: fileCount - 1 }, (_, at) => at).filter((at) => !used.has(at)) }
}

export function groupedChanges(slots: readonly ImageSlot[], matching: Matching): { groupId: string; questionId: string; own: number | null; options: Record<number, number> }[] {
  const byQuestion = new Map<string, { groupId: string; questionId: string; own: number | null; options: Record<number, number> }>()
  for (const { slot, file } of changesOf(slots, matching)) {
    const entry = byQuestion.get(slot.questionId) ?? { groupId: slot.groupId, questionId: slot.questionId, own: null, options: {} }
    if (slot.option === null) entry.own = file
    else entry.options[slot.option] = file
    byQuestion.set(slot.questionId, entry)
  }
  return [...byQuestion.values()]
}
