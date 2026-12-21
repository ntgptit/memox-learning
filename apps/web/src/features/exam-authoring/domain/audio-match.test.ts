import { describe, expect, it } from 'vitest'

import { blankQuestion, type AuthoringGroup } from './exam-authoring'
import { audioChanges, audioSlotsOf, matchAudioByName, questionAudioSlotsOf } from './audio-match'

const group = (id: string, first: number, count: number, listening = true): AuthoringGroup => ({
  id, templateGroupId: 't', template: { label: count === 1 ? String(first) : `${first}~${first + count - 1}`, questionCount: count, hasPassage: false, hasPassageImage: false, hasTranscript: listening, questionContent: 'text' },
  position: 1, firstNumber: first, instruction: '', example: null, body: '', transcript: '', media: null, audioStartMs: null, optionKind: 'text', optionColumns: 1, promptMode: 'hidden', sourceId: null,
  questions: Array.from({ length: count }, (_, index) => ({ ...blankQuestion({ optionKind: 'text' }, 2), id: `${id}-${index}`, number: first + index })),
})

describe('audio slots', () => {
  it('are the listening groups made from a template, with the number their first question has', () => {
    const slots = audioSlotsOf([group('g1', 1, 3), group('g2', 4, 1), group('r1', 5, 2, false)])
    expect(slots.map((slot) => [slot.label, slot.firstQuestion])).toEqual([['1~3', 1], ['4', 4]])
  })
})

describe('matching audio by name', () => {
  const slots = audioSlotsOf([group('g1', 1, 3), group('g2', 4, 1), group('g3', 5, 2)])
  it('matches a file to the group that starts at the number in its name', () => {
    const matching = matchAudioByName(slots, { bySlot: {}, unmatched: [] }, ['1.mp3', 'nhom_5.mp3', 'cuoi.mp3', '2.mp3'], 0)
    expect(matching.bySlot).toEqual({ g1: 0, g3: 1 })
    expect(matching.unmatched).toEqual([2, 3])
  })
  it('keeps what is matched when more files come, and says what each group would get', () => {
    const first = matchAudioByName(slots, { bySlot: {}, unmatched: [] }, ['1.mp3'], 0)
    const next = matchAudioByName(slots, first, ['4.mp3'], 1)
    expect(next.bySlot).toEqual({ g1: 0, g2: 1 })
    expect(audioChanges(slots, next).map((change) => [change.slot.key, change.file, change.replaces])).toEqual([['g1', 0, false], ['g2', 1, false]])
  })
})

describe('audio of each question', () => {
  it('has a place per question of the listening groups, named by the question number', () => {
    const slots = questionAudioSlotsOf([group('g1', 1, 2), group('r1', 3, 2, false)])
    expect(slots.map((slot) => [slot.label, slot.firstQuestion, slot.questionId])).toEqual([['1', 1, 'g1-0'], ['2', 2, 'g1-1']])
    const matching = matchAudioByName(slots, { bySlot: {}, unmatched: [] }, ['2.mp3', 'câu 1.mp3'], 0)
    expect(matching.bySlot).toEqual({ 'g1-1': 0, 'g1-0': 1 })
  })
})
