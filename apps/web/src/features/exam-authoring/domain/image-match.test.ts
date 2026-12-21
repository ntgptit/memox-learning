import { describe, expect, it } from 'vitest'

import { blankQuestion, type AuthoringGroup, type AuthoringQuestion, type GroupTemplate, type MediaRef } from './exam-authoring'
import { assign, changesOf, emptySlots, extendMatching, groupedChanges, imageSlotsOf, matchByName, numbersInName, withoutImageFile } from './image-match'

const picture: MediaRef = { id: 'm1', name: 'cu.png', kind: 'image', status: 'draft' }
const question = (number: number, patch: Partial<AuthoringQuestion> = {}): AuthoringQuestion => ({ ...blankQuestion({ optionKind: 'text' }, 2), id: `q${number}`, number, ...patch })
const template = (patch: Partial<GroupTemplate> = {}): GroupTemplate => ({ label: 'x', questionCount: 2, hasPassage: false, hasPassageImage: false, hasTranscript: false, questionContent: 'text', ...patch })
const group = (id: string, first: number, count: number, patch: Partial<AuthoringGroup> = {}, tpl: GroupTemplate | null = template()): AuthoringGroup => ({
  id, templateGroupId: tpl === null ? null : 't', template: tpl, position: 1, firstNumber: first, instruction: '', example: null, body: '', transcript: '', media: null, audioStartMs: null,
  optionKind: 'text', optionColumns: 1, promptMode: 'shown', sourceId: null, questions: Array.from({ length: count }, (_, index) => question(first + index)), ...patch,
})

describe('imageSlotsOf', () => {
  it('has a place for the picture of each question of a picture-question group', () => {
    const slots = imageSlotsOf([group('g1', 5, 2, {}, template({ questionContent: 'image' })), group('g2', 7, 1)])
    expect(slots.map((slot) => slot.key)).toEqual(['q5', 'q6'])
  })

  it('has four places per question for a group whose options are pictures, and knows what is there', () => {
    const withPicture = group('g1', 1, 1, { optionKind: 'image', questions: [question(1, { options: [{ body: '', media: picture }, { body: '', media: null }, { body: '', media: null }, { body: '', media: null }] })] })
    const slots = imageSlotsOf([withPicture])
    expect(slots.map((slot) => slot.key)).toEqual(['q1o1', 'q1o2', 'q1o3', 'q1o4'])
    expect(slots[0]?.current).toBe(picture)
    expect(slots[1]?.current).toBeNull()
  })

  it('leaves out groups written by hand', () => {
    expect(imageSlotsOf([group('g1', 1, 2, { optionKind: 'image' }, null)])).toEqual([])
  })
})

describe('matching by the numbers in the name', () => {
  const slots = imageSlotsOf([group('g1', 5, 2, {}, template({ questionContent: 'image' })), group('g2', 1, 1, { optionKind: 'image' })])
  it('reads every number of a name', () => {
    expect(numbersInName('tranh_05-2.png')).toEqual([5, 2])
    expect(numbersInName('cover.png')).toEqual([])
  })
  it('matches a question by one number and an option by two', () => {
    const { bySlot, unmatched } = matchByName(slots, ['5.png', '6.jpg', '1-2.png', '1_4.webp'])
    expect(bySlot).toEqual({ q5: 0, q6: 1, q1o2: 2, q1o4: 3 })
    expect(unmatched).toEqual([])
  })
  it('keeps the first file for a place and leaves the rest, and files without a place, unmatched', () => {
    const { bySlot, unmatched } = matchByName(slots, ['5.png', 'câu 5 (lại).png', 'scan.png', '99.png'])
    expect(bySlot).toEqual({ q5: 0 })
    expect(unmatched).toEqual([1, 2, 3])
  })
  it('says what is still empty and what applying would change', () => {
    const matching = matchByName(slots, ['5.png'])
    expect(emptySlots(slots, matching).map((slot) => slot.key)).toEqual(['q6', 'q1o1', 'q1o2', 'q1o3', 'q1o4'])
    expect(changesOf(slots, matching)).toEqual([{ slot: slots[0], file: 0, replaces: false }])
  })
})

describe('assign', () => {
  const slots = imageSlotsOf([group('g1', 5, 2, {}, template({ questionContent: 'image' }))])
  it('moves a file to another place by hand and frees the place it left', () => {
    const matching = matchByName(slots, ['5.png', 'extra.png'])
    expect(assign(matching, 'q6', 0, 2)).toEqual({ bySlot: { q6: 0 }, unmatched: [1] })
    expect(assign(matching, 'q5', null, 2)).toEqual({ bySlot: {}, unmatched: [0, 1] })
  })
})

describe('adding and removing files', () => {
  const slots = imageSlotsOf([group('g1', 5, 3, {}, template({ questionContent: 'image' }))])
  it('puts later files into the places still free and keeps what is matched', () => {
    const first = matchByName(slots, ['5.png'])
    const next = extendMatching(slots, first, ['6.png', 'lạ.png', '5 (lại).png'], 1)
    expect(next.bySlot).toEqual({ q5: 0, q6: 1 })
    expect(next.unmatched).toEqual([2, 3])
  })
  it('frees the place of a removed file and shifts the later ones', () => {
    const matching = matchByName(slots, ['5.png', '6.png', '7.png'])
    expect(withoutImageFile(matching, 1, 3)).toEqual({ bySlot: { q5: 0, q7: 1 }, unmatched: [] })
  })
})

describe('groupedChanges', () => {
  it('gathers the pictures of one question into one change', () => {
    const slots = imageSlotsOf([group('g1', 1, 2, { optionKind: 'image' })])
    const matching = matchByName(slots, ['1-1.png', '1-3.png', '2-2.png'])
    expect(groupedChanges(slots, matching)).toEqual([
      { groupId: 'g1', questionId: 'q1', own: null, options: { 1: 0, 3: 1 } },
      { groupId: 'g1', questionId: 'q2', own: null, options: { 2: 2 } },
    ])
  })
})
