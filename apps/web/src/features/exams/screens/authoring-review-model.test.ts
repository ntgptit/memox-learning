import { describe, expect, it } from 'vitest'

import type { ReviewGroup } from '@/features/exam-authoring'

import { examGroupsOf, startIndexOf } from './authoring-review-model'

const group: ReviewGroup = {
  ref: 'g1',
  skill: 'reading',
  kind: 'passage',
  body: '본문',
  media: { id: 'm1', kind: 'image', mimeType: 'image/png' },
  instruction: '[41~42]',
  example: null,
  format: { optionStyle: 'image', promptMode: 'hidden' },
  questions: [
    { ref: 'q1', number: 41, type: 'mcq', prompt: '질문', media: null, points: 2, options: [{ position: 1, body: 'a', media: null }], correct: 1, explanation: '해설', stemBoxes: [], optionColumns: 2 },
    { ref: 'q2', number: 42, type: 'fill', prompt: '', media: null, points: 2, options: [], correct: null, explanation: '', stemBoxes: ['상자'], optionColumns: 1 },
  ],
}

describe('examGroupsOf', () => {
  it('reads a reviewed group as the learner question view draws it, with the answers apart', () => {
    const { groups, answers } = examGroupsOf([group])
    expect(groups[0]).toMatchObject({ ref: 'g1', kind: 'passage', body: '본문', media: { id: 'm1', kind: 'image' }, audioStartMs: null, format: { optionStyle: 'image', promptMode: 'hidden', optionKind: 'image' } })
    expect(groups[0]?.questions[0]).toMatchObject({ ref: 'q1', number: 41, optionColumns: 2, options: [{ position: 1, body: 'a', media: null }] })
    expect(answers.get('q1')).toEqual({ right: 1, explanation: '해설' })
    expect(answers.get('q2')).toEqual({ right: null, explanation: '' })
  })
})

describe('previewGroupOf', () => {
  it('reads a group being written as the learner question view draws it, its right answers apart', async () => {
    const { previewGroupOf } = await import('./authoring-review-model')
    const written = {
      id: 'g9', position: 2, firstNumber: 7, instruction: '[7~8]', example: null, body: '', transcript: '남자: …', media: { id: 'a1', name: 'bai.mp3', kind: 'audio' as const, status: 'draft' as const },
      audioStartMs: 1500, optionKind: 'text' as const, optionColumns: 1 as const, promptMode: 'shown' as const, sourceId: null,
      questions: [{ id: 'q7', number: 7, type: 'mcq' as const, prompt: '질문', stemBoxes: [], media: null, points: 3, options: [{ body: '가', media: null }, { body: '나', media: null }], correct: 2, accepted: [], explanation: '', tagIds: [] }],
    }
    const { group, answers } = previewGroupOf(written, 'listening')
    expect(group).toMatchObject({ ref: 'g9', skill: 'listening', kind: 'audio', media: { id: 'a1', kind: 'audio' }, audioStartMs: 1500, format: null })
    expect(group.questions[0]).toMatchObject({ ref: 'q7', number: 7, options: [{ position: 1, body: '가' }, { position: 2, body: '나' }] })
    expect(answers.get('q7')).toEqual({ right: 2, explanation: '' })
  })
})

describe('startIndexOf (SCR-A-EXAM-REVIEW ?q, ACT-A-EXAM-REPORT-OPEN)', () => {
  const numbers = [31, 32, 33, 34]
  it('opens on the question with that number', () => {
    expect(startIndexOf(numbers, 33)).toBe(2)
  })
  it('opens on the first when there is no ?q or the content has no such question', () => {
    expect(startIndexOf(numbers, undefined)).toBe(0)
    expect(startIndexOf(numbers, 99)).toBe(0)
    expect(startIndexOf([], 3)).toBe(0)
  })
})
