import { describe, expect, it } from 'vitest'

import { blankQuestion, type AuthoringGroup, type AuthoringQuestion, type GroupTemplate } from './exam-authoring'
import { blockingOf, completeSteps, draftsOf, firstGroupToWrite, firstOpenStep, flowStepsOf, missingOf, previewStepsOf, summaryOf } from './group-flow'

const template = (patch: Partial<GroupTemplate> = {}): GroupTemplate => ({ label: '19~20', questionCount: 2, hasPassage: true, hasPassageImage: false, hasTranscript: false, questionContent: 'text', ...patch })

function question(number: number, patch: Partial<AuthoringQuestion> = {}): AuthoringQuestion {
  return { ...blankQuestion({ optionKind: 'text' }, 2), id: `q${number}`, number, ...patch }
}

function group(patch: Partial<AuthoringGroup> = {}, tpl: GroupTemplate = template()): AuthoringGroup & { template: GroupTemplate } {
  return {
    id: 'g1', templateGroupId: 't1', position: 1, firstNumber: 19, instruction: '※ [19～20]', example: null, body: '', transcript: '', media: null, audioStartMs: null,
    optionKind: 'text', optionColumns: 1, promptMode: 'shown', sourceId: null, questions: [question(19), question(20)], ...patch,
    template: tpl,
  }
}

const filled = (number: number): AuthoringQuestion =>
  question(number, { prompt: 'Câu hỏi', options: [1, 2, 3, 4].map((at) => ({ body: `Lựa chọn ${at}`, media: null })), correct: 2 })

describe('flowStepsOf', () => {
  it('puts the passage step first only when the template has a passage or a picture of it', () => {
    expect(flowStepsOf(group()).map((step) => step.kind)).toEqual(['passage', 'question', 'question'])
    expect(flowStepsOf(group({}, template({ hasPassage: false }))).map((step) => step.kind)).toEqual(['question', 'question'])
    expect(flowStepsOf(group({}, template({ hasPassage: false, hasPassageImage: true }))).map((step) => step.kind)).toEqual(['passage', 'question', 'question'])
  })
})

describe('missingOf', () => {
  it('asks for the passage text, or for its picture when the template says picture', () => {
    const g = group()
    expect(missingOf(g, draftsOf(g), { kind: 'passage' })).toEqual([{ kind: 'passage' }])
    const withText = group({ body: 'Bài đọc' })
    expect(missingOf(withText, draftsOf(withText), { kind: 'passage' })).toEqual([])
    const picture = group({}, template({ hasPassage: false, hasPassageImage: true }))
    expect(missingOf(picture, draftsOf(picture), { kind: 'passage' })).toEqual([{ kind: 'image' }])
  })

  it('lists what a question lacks: its text, the empty options and the right answer', () => {
    const g = group()
    expect(missingOf(g, draftsOf(g), { kind: 'question', index: 0 })).toEqual([{ kind: 'prompt' }, { kind: 'options', positions: [1, 2, 3, 4] }, { kind: 'correct' }])
    const done = group({ questions: [filled(19), question(20)] })
    expect(missingOf(done, draftsOf(done), { kind: 'question', index: 0 })).toEqual([])
  })

  it('asks each question of a mixed group for what it carries (TOPIK II reading 9~12: pictures, then texts)', () => {
    const mixed = group({ questions: [{ ...filled(9), prompt: '' }, { ...filled(10), prompt: '' }] }, template({ hasPassage: false, questionContents: ['image', 'text'] }))
    const drafts = draftsOf(mixed)
    expect(missingOf(mixed, drafts, { kind: 'question', index: 0 })).toEqual([])
    expect(missingOf(mixed, drafts, { kind: 'question', index: 1 })).toEqual([{ kind: 'prompt' }])
    const [picture, text] = previewStepsOf(mixed, 'reading', { ...drafts, questions: drafts.questions.map((draft) => ({ ...draft, prompt: 'p' })) }, { kind: 'question', index: 1 }, 'upto')
    expect(picture?.question.prompt).toBe('')
    expect(text?.question.prompt).toBe('p')
  })

  it('does not hold a picture question for its picture, nor text of a hidden prompt', () => {
    const picture = group({ questions: [filled(5)] }, template({ hasPassage: false, questionContent: 'image', questionCount: 1 }))
    expect(missingOf(picture, draftsOf(picture), { kind: 'question', index: 0 })).toEqual([])
    const hidden = group({ promptMode: 'hidden', questions: [{ ...filled(1), prompt: '' }] }, template({ hasPassage: false, questionCount: 1 }))
    expect(missingOf(hidden, draftsOf(hidden), { kind: 'question', index: 0 })).toEqual([])
  })

  it('keeps a media-only group open until its files are there, yet lets the next button work without them', () => {
    const t = template({ hasPassage: false, questionCount: 1 })
    const open = group({ optionKind: 'image', promptMode: 'hidden', questions: [{ ...question(1), prompt: '' }] }, t)
    const step = { kind: 'question', index: 0 } as const
    const lacking = missingOf(open, draftsOf(open), step)
    expect(lacking).toEqual([{ kind: 'optionMedia', positions: [1, 2, 3, 4] }, { kind: 'correct' }])
    expect(blockingOf(open, lacking)).toEqual([])
    expect(firstGroupToWrite([open])).toBe(open.id)
    expect(completeSteps(open, draftsOf(open), flowStepsOf(open))).toBe(0)
  })

  it('counts a media-only group as done only with the right answer and every file', () => {
    const picture = { id: 'img', name: 'a.png', kind: 'image', status: 'draft' } as const
    const done = group({ optionKind: 'image', promptMode: 'hidden', questions: [{ ...filled(1), prompt: '', options: [1, 2, 3, 4].map(() => ({ body: '', media: picture })) }] }, template({ hasPassage: false, questionCount: 1 }))
    expect(missingOf(done, draftsOf(done), { kind: 'question', index: 0 })).toEqual([])
  })

  it('asks the text of an image_text option as well as its file, as the publish check does', () => {
    const picture = { id: 'img', name: 'a.png', kind: 'image', status: 'draft' } as const
    const g = group({ optionKind: 'image_text', questions: [{ ...filled(1), options: [1, 2, 3, 4].map(() => ({ body: '', media: picture })) }] }, template({ hasPassage: false, questionCount: 1 }))
    expect(missingOf(g, draftsOf(g), { kind: 'question', index: 0 })).toEqual([{ kind: 'options', positions: [1, 2, 3, 4] }])
    const typed = group({ optionKind: 'image_text', questions: [{ ...filled(1), options: [1, 2, 3, 4].map(() => ({ body: 'x', media: picture })) }] }, template({ hasPassage: false, questionCount: 1 }))
    expect(missingOf(typed, draftsOf(typed), { kind: 'question', index: 0 })).toEqual([])
  })

  it('still holds the next button for the right answer of a picture group with text (image_text)', () => {
    const g = group({ optionKind: 'image_text', questions: [question(1)] }, template({ hasPassage: false, questionCount: 1 }))
    expect(blockingOf(g, missingOf(g, draftsOf(g), { kind: 'question', index: 0 }))).toContainEqual({ kind: 'correct' })
  })
})

describe('progress', () => {
  it('opens a reopened group at its first step that is not complete, never past a gap', () => {
    const g = group({ body: 'Bài đọc', questions: [filled(19), question(20)] })
    const drafts = draftsOf(g)
    const steps = flowStepsOf(g)
    expect(completeSteps(g, drafts, steps)).toBe(2)
    expect(firstOpenStep(g, drafts, steps)).toBe(2)
    const gap = group({ body: 'Bài đọc', questions: [question(19), filled(20)] })
    expect(completeSteps(gap, draftsOf(gap), flowStepsOf(gap))).toBe(1)
  })

  it('opens an untouched listening group at its audio step, though that step is never required, and a written one where it left off', () => {
    const listening = template({ hasPassage: false, hasTranscript: true })
    const fresh = group({}, listening)
    expect(flowStepsOf(fresh).map((step) => step.kind)).toEqual(['audio', 'question', 'question'])
    expect(missingOf(fresh, draftsOf(fresh), { kind: 'audio' })).toEqual([])
    expect(firstOpenStep(fresh, draftsOf(fresh), flowStepsOf(fresh))).toBe(0)
    const started = group({ questions: [filled(19), question(20)] }, listening)
    expect(firstOpenStep(started, draftsOf(started), flowStepsOf(started))).toBe(2)
    const withStart = group({ audioStartMs: 65000 }, listening)
    expect(firstOpenStep(withStart, draftsOf(withStart), flowStepsOf(withStart))).toBe(1)
    const audio = { id: 'a1', name: 'de.mp3', kind: 'audio', status: 'draft' } as const
    const withFile = group({ media: audio }, listening)
    expect(firstOpenStep(withFile, draftsOf(withFile, 'single'), flowStepsOf(withFile))).toBe(0)
    expect(firstOpenStep(withFile, draftsOf(withFile, 'per_group'), flowStepsOf(withFile))).toBe(0)
    const picture = { id: 'p1', name: 'a.png', kind: 'image', status: 'draft' } as const
    const withQuestionFile = group({ questions: [question(19, { media: picture }), question(20)] }, listening)
    expect(firstOpenStep(withQuestionFile, draftsOf(withQuestionFile), flowStepsOf(withQuestionFile))).not.toBe(0)
    const reading = group({})
    expect(firstOpenStep(reading, draftsOf(reading), flowStepsOf(reading))).toBe(0)
  })

  it('stays on the last step when everything is complete', () => {
    const g = group({ body: 'Bài đọc', questions: [filled(19), filled(20)] })
    expect(firstOpenStep(g, draftsOf(g), flowStepsOf(g))).toBe(2)
  })
})

describe('summaryOf', () => {
  it('gives the first words of what was written and the right option', () => {
    const g = group({ body: 'Bài đọc', questions: [filled(19), question(20)] })
    expect(summaryOf(g, draftsOf(g), { kind: 'question', index: 0 })).toEqual({ kind: 'question', text: 'Câu hỏi', correct: 2 })
  })
})

describe('previewStepsOf', () => {
  const g = group({ body: 'Bài đọc', questions: [filled(19), filled(20)] })
  it('builds the question of the step, or every question from the first to it', () => {
    expect(previewStepsOf(g, 'reading', draftsOf(g), { kind: 'question', index: 1 }, 'one').map((one) => one.question.number)).toEqual([20])
    expect(previewStepsOf(g, 'reading', draftsOf(g), { kind: 'question', index: 1 }, 'upto').map((one) => one.question.number)).toEqual([19, 20])
  })
  it('shows the passage and the template instruction to the learner', () => {
    const [one] = previewStepsOf(g, 'reading', draftsOf(g), { kind: 'passage' }, 'one')
    expect(one?.group.body).toBe('Bài đọc')
    expect(one?.group.kind).toBe('passage')
    expect(one?.group.instruction).toBe('※ [19～20]')
  })
})

describe('the audio step of a listening group', () => {
  const listening = (patch: Partial<AuthoringGroup> = {}) => group({ promptMode: 'hidden', questions: [filled(1), filled(2)], ...patch }, template({ label: '1~2', hasPassage: false, hasTranscript: true }))

  it('comes first, before the questions', () => {
    expect(flowStepsOf(listening()).map((step) => step.kind)).toEqual(['audio', 'question', 'question'])
  })

  it('never holds the audio step for a file: it is matched afterwards', () => {
    const g = listening()
    expect(missingOf(g, draftsOf(g, 'per_group'), { kind: 'audio' })).toEqual([])
    expect(missingOf(g, draftsOf(g, 'single'), { kind: 'audio' })).toEqual([])
    expect(missingOf(g, draftsOf(g, null), { kind: 'audio' })).toEqual([])
  })

  it('takes a start time as m:ss, or none, and refuses anything else', () => {
    const g = listening()
    const drafts = draftsOf(g, 'single')
    expect(missingOf(g, { ...drafts, audioStart: '1:05' }, { kind: 'audio' })).toEqual([])
    expect(missingOf(g, { ...drafts, audioStart: '' }, { kind: 'audio' })).toEqual([])
    expect(missingOf(g, { ...drafts, audioStart: 'abc' }, { kind: 'audio' })).toEqual([{ kind: 'audioStart' }])
  })

  it('does not hold a question for its own audio when the exam brings a file per question', () => {
    const g = listening()
    const drafts = draftsOf(g, 'per_question')
    expect(missingOf(g, drafts, { kind: 'question', index: 0 })).not.toContainEqual({ kind: 'audio' })
    const withFile = { ...drafts, questions: drafts.questions.map((question) => ({ ...question, media: { id: 'a', name: '1.mp3', kind: 'audio' as const, status: 'draft' as const } })) }
    expect(missingOf(g, withFile, { kind: 'question', index: 0 })).toEqual([])
    expect(missingOf(g, draftsOf(g, 'single'), { kind: 'question', index: 0 })).not.toContainEqual({ kind: 'audio' })
  })

  it('puts the start of the group into what the learner hears', () => {
    const g = listening()
    const [one] = previewStepsOf(g, 'listening', { ...draftsOf(g, 'single'), audioStart: '1:05' }, { kind: 'audio' }, 'one')
    expect(one?.group.audioStartMs).toBe(65000)
    expect(one?.group.kind).toBe('audio')
  })
})
