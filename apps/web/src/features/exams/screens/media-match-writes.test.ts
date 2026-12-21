import { describe, expect, it } from 'vitest'

import type { AuthoringGroup, ExamAuthoring } from '@/features/exam-authoring'

import { audioWrites, imageWrites } from './media-match-writes'

const file = (id: string, kind: 'audio' | 'image' = 'image') => ({ id, name: `${id}.png`, kind, status: 'draft' as const })
const question = (id: string, number: number) => ({ id, number, type: 'mcq' as const, prompt: '', stemBoxes: [], media: null, points: 3, options: [1, 2].map(() => ({ body: '', media: null })), correct: 1, accepted: [], explanation: '', tagIds: [] })
const template = { label: '1～2', questionCount: 2, hasPassage: false, hasPassageImage: false, hasTranscript: true, questionContent: 'image' as const }
const group = (id: string, first: number, change: Partial<AuthoringGroup> = {}): AuthoringGroup => ({
  id, position: 1, firstNumber: first, instruction: '', example: null, body: '', transcript: '', media: null, audioStartMs: null, optionKind: 'image', optionColumns: 2, promptMode: 'hidden', sourceId: null,
  questions: [question(`${id}-q1`, first), question(`${id}-q2`, first + 1)], template, ...change,
})
const authoring: ExamAuthoring = {
  exam: { id: 'e1', title: 'Đề', code: 'de', status: 'draft', audioMode: 'single', audioMedia: null, personal: false, kind: 'test', kindLocked: false },
  frame: { formatCode: 'topik-i', formatName: 'TOPIK I', skill: 'listening', questionCount: 30, durationSeconds: 2400, maxScore: 100, points: null },
  groups: [group('g1', 1), group('g2', 3, { audioStartMs: 1000 })],
}

describe('imageWrites (ACT-A-IMAGE-MATCH-APPLY)', () => {
  it('writes each question once, with its own picture and its options together', () => {
    const slots = [
      { key: 'q1', groupId: 'g1', questionId: 'g1-q1', questionNumber: 1, option: null, current: null },
      { key: 'q1o2', groupId: 'g1', questionId: 'g1-q1', questionNumber: 1, option: 2, current: null },
      { key: 'q3', groupId: 'g2', questionId: 'g2-q1', questionNumber: 3, option: null, current: null },
    ]
    const writes = imageWrites(authoring, slots, { bySlot: { q1: 0, q1o2: 1 }, unmatched: [2] }, [file('a'), file('b'), file('c')])
    expect(writes).toHaveLength(1)
    const [write] = writes
    expect(write?.kind === 'question' && write.draft.media?.id).toBe('a')
    expect(write?.kind === 'question' && write.draft.options.map((option) => option.media?.id ?? null)).toEqual([null, 'b'])
  })
})

describe('audioWrites (ACT-A-IMAGE-MATCH-MODE, -AUDIO-START, -AUDIO-ASSIGN, -AUDIO-QUESTION)', () => {
  const base = { mode: 'single' as const, modeChanged: false, singleFile: null, files: [], matching: { bySlot: {}, unmatched: [] }, slots: [], changedStarts: [], startOf: () => '' }

  it('one file for the exam: the file on the exam, then the changed starts of the groups', () => {
    const slot = { key: 'g2', groupId: 'g2', label: '3～4', firstQuestion: 3, current: null, startMs: 1000, questionId: null }
    const writes = audioWrites(authoring, { ...base, singleFile: file('all', 'audio'), changedStarts: [slot], startOf: () => '1:05' })
    expect(writes[0]).toEqual({ kind: 'exam', patch: { title: 'Đề', code: 'de', audioMode: 'single', audioMediaId: 'all' } })
    expect(writes[1]?.kind === 'group' && writes[1].draft.audioStartMs).toBe(65000)
  })

  it('a file per group: the new way on the exam, then each matched group with its file', () => {
    const slot = { key: 'g1', groupId: 'g1', label: '1～2', firstQuestion: 1, current: null, startMs: null, questionId: null }
    const writes = audioWrites(authoring, { ...base, mode: 'per_group', modeChanged: true, files: [file('one', 'audio')], matching: { bySlot: { g1: 0 }, unmatched: [] }, slots: [slot] })
    expect(writes.map((write) => write.kind)).toEqual(['exam', 'group'])
    expect(writes[0]?.kind === 'exam' && writes[0].patch).toEqual(expect.objectContaining({ audioMode: 'per_group', audioMediaId: null }))
    expect(writes[1]?.kind === 'group' && writes[1].draft.media?.id).toBe('one')
  })

  it('a file per question: each matched question written with its file', () => {
    const slot = { key: 'g1-q2', groupId: 'g1', label: '2', firstQuestion: 2, current: null, startMs: null, questionId: 'g1-q2' }
    const writes = audioWrites({ ...authoring, exam: { ...authoring.exam, audioMode: 'per_question' } }, { ...base, mode: 'per_question', files: [file('q2', 'audio')], matching: { bySlot: { 'g1-q2': 0 }, unmatched: [] }, slots: [slot] })
    expect(writes).toEqual([{ kind: 'question', groupId: 'g1', questionId: 'g1-q2', draft: expect.objectContaining({ media: expect.objectContaining({ id: 'q2' }) }) }])
  })

  it('nothing changed: nothing written', () => {
    expect(audioWrites(authoring, base)).toEqual([])
  })
})
