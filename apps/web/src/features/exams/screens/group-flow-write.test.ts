import { describe, expect, it } from 'vitest'

import type { FlowDrafts, TemplateGroup } from '@/features/exam-authoring'

import { flowWriteOf } from './group-flow-write'

const question = { id: 'q1', number: 1, type: 'mcq' as const, prompt: '', stemBoxes: [], media: null, points: 4, options: [{ body: 'a', media: null }], correct: null, accepted: [], explanation: '', tagIds: [] }
const group: TemplateGroup = {
  id: 'g1', position: 1, firstNumber: 1, instruction: '※ [1～4]', example: null, body: 'old', transcript: 'old', media: { id: 'm-old', name: 'a.mp3', kind: 'audio', status: 'draft' }, audioStartMs: 5000,
  optionKind: 'text', optionColumns: 2, promptMode: 'hidden', sourceId: null, questions: [question],
  template: { label: '1～4', questionCount: 2, hasPassage: false, hasPassageImage: false, hasTranscript: true, questionContent: 'text' },
}
const drafts = (change: Partial<FlowDrafts>): FlowDrafts => ({ passage: '', groupMedia: null, transcript: '', audioStart: '', audioMode: 'per_group', questions: [{ ...question, correct: 2 }, { ...question, prompt: 'mới' }], ...change })

describe('flowWriteOf (SCR-A-QUESTION-GROUP, ACT-A-QUESTION-GROUP-FLOW-NEXT)', () => {
  it('writes the group with its own file and transcript when the exam has a file per group', () => {
    const file = { id: 'm-new', name: 'b.mp3', kind: 'audio' as const, status: 'draft' as const }
    const write = flowWriteOf(group, { kind: 'audio' }, drafts({ groupMedia: file, transcript: 'lời thoại' }))
    expect(write).toEqual({ kind: 'group', groupId: 'g1', draft: expect.objectContaining({ media: file, transcript: 'lời thoại', audioStartMs: 5000, instruction: '※ [1～4]' }) })
  })

  it('writes where the group starts in the exam file, keeping its saved file, when the exam has one file', () => {
    const write = flowWriteOf(group, { kind: 'audio' }, drafts({ audioMode: 'single', audioStart: '1:05' }))
    expect(write.kind === 'group' && write.draft).toEqual(expect.objectContaining({ audioStartMs: 65000, media: group.media }))
    const blank = flowWriteOf(group, { kind: 'audio' }, drafts({ audioMode: 'single', audioStart: '' }))
    expect(blank.kind === 'group' && blank.draft.audioStartMs).toBeNull()
  })

  it('writes the passage text and picture on the group', () => {
    const write = flowWriteOf(group, { kind: 'passage' }, drafts({ passage: '본문', groupMedia: null }))
    expect(write.kind === 'group' && write.draft).toEqual(expect.objectContaining({ body: '본문', media: null }))
  })

  it('writes a question step on its question, or as a new one when the group has none there yet', () => {
    expect(flowWriteOf(group, { kind: 'question', index: 0 }, drafts({}))).toEqual({ kind: 'question', groupId: 'g1', questionId: 'q1', draft: expect.objectContaining({ correct: 2 }) })
    expect(flowWriteOf(group, { kind: 'question', index: 1 }, drafts({}))).toEqual({ kind: 'question', groupId: 'g1', questionId: null, draft: expect.objectContaining({ prompt: 'mới' }) })
  })
})
