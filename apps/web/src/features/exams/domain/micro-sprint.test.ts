import { describe, expect, it } from 'vitest'

import type { ExamGroup, ExamQuestion } from './exam-model'
import { buildMicroSprint, gradeSprintAnswer, normalizeInstruction, planMicroSprint, sprintStepKey, summarizeMicroSprint, type DownloadedExamSource } from './micro-sprint'
import type { MistakeVaultEntry } from './mistake-srs'

const NOW_MS = Date.parse('2026-12-16T00:00:00.000Z')

const question = (ref: string, number: number, type: 'mcq' | 'fill' = 'mcq'): ExamQuestion => ({
  ref,
  number,
  type,
  prompt: `prompt ${ref}`,
  points: 2,
  media: null,
  options: type === 'mcq' ? [1, 2, 3, 4].map((position) => ({ position, body: `option ${position}`, media: null })) : [],
  stemBoxes: [],
  optionColumns: 1,
})

const group = (ref: string, skill: 'listening' | 'reading', instruction: string, questions: ExamQuestion[]): ExamGroup => ({
  ref,
  skill,
  kind: skill === 'listening' ? 'audio' : 'passage',
  body: '',
  media: null,
  audioStartMs: null,
  instruction,
  example: null,
  format: null,
  questions,
})

const source: DownloadedExamSource = {
  versionId: 'v1',
  examId: 'e1',
  examTitle: 'Exam 1',
  groups: [
    group('g1', 'listening', '[1~2] Listen and choose.', [question('q1', 1), question('q2', 2)]),
    group('g2', 'reading', '[3~4] Choose the main idea.', [question('q3', 3), question('q4', 4, 'fill')]),
    group('g3', 'reading', '[5~6] Put the sentences in order.', [question('q5', 5), question('q6', 6)]),
  ],
  keys: {
    q1: { rightAnswer: 1, explanation: 'one' },
    q2: { rightAnswer: 2, explanation: 'two' },
    q3: { rightAnswer: 3, explanation: 'three' },
    q4: { rightAnswer: ['Seoul'], explanation: 'capital' },
    q5: { rightAnswer: 4, explanation: 'five' },
  },
  transcripts: { g1: 'Man: hello.' },
}

const mistake = (id: string, ref: string, overrides: Partial<MistakeVaultEntry> = {}): MistakeVaultEntry => ({
  id,
  examId: 'e1',
  versionId: 'v1',
  questionRef: ref,
  skill: 'reading',
  box: 1,
  wrongCount: 1,
  streak: 0,
  nextReviewAt: '2026-12-15T00:00:00.000Z',
  lastWrongAt: '2026-12-10T00:00:00.000Z',
  lastReviewedAt: null,
  masteredAt: null,
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
  ...overrides,
})

describe('micro sprint', () => {
  it('takes five keyed questions by default, due mistakes first, then other active mistakes', () => {
    const mistakes = [mistake('m5', 'q5', { nextReviewAt: '2026-12-30T00:00:00.000Z' }), mistake('m3', 'q3'), mistake('m6', 'q6'), mistake('m4', 'q4', { masteredAt: '2026-12-01T00:00:00.000Z' })]
    const steps = buildMicroSprint([source], mistakes, {}, NOW_MS)
    expect(steps).toHaveLength(5)
    expect(steps.slice(0, 2).map((step) => [step.step.question.ref, step.reason, step.mistakeId])).toEqual([
      ['q3', 'due_mistake', 'm3'],
      ['q5', 'mistake', 'm5'],
    ])
    expect(steps.map((step) => step.step.question.ref)).not.toContain('q6')
    expect(steps.find((step) => step.step.question.ref === 'q4')?.mistakeId).toBeNull()
  })

  it('keeps the full group, key, explanation and transcript of every step', () => {
    const [first] = buildMicroSprint([source], [], { skill: 'listening', count: 1 }, NOW_MS)
    expect(first?.step.group.ref).toBe('g1')
    expect(first?.step.group.questions).toHaveLength(2)
    expect(first?.transcript).toBe('Man: hello.')
    expect(typeof first?.rightAnswer).toBe('number')
    expect(first?.explanation).not.toBe('')
  })

  it('filters by skill and keeps only questions of the focus instruction', () => {
    const steps = buildMicroSprint([source], [], { skill: 'reading', count: 5, focusInstruction: 'PUT the sentences  in order.' }, NOW_MS)
    expect(steps.map((step) => [step.step.question.ref, step.reason])).toEqual([['q5', 'focus']])
    expect(buildMicroSprint([source], [], { skill: 'reading', count: 10 }, NOW_MS).every((step) => step.step.group.skill === 'reading')).toBe(true)
  })

  it('does not let due mistakes of another type push out the focus type', () => {
    const mistakes = [mistake('m3', 'q3'), mistake('m4', 'q4')]
    const steps = buildMicroSprint([source], mistakes, { skill: 'reading', count: 5, focusInstruction: '[5~6] Put the sentences in order.' }, NOW_MS)
    expect(steps.map((step) => step.step.question.ref)).toEqual(['q5'])
  })

  it('matches the focus type exactly, not a longer instruction that contains it', () => {
    const similar: DownloadedExamSource = {
      ...source,
      versionId: 'v2',
      groups: [
        group('k1', 'reading', '[1~2] Choose the main idea', [question('p1', 1)]),
        group('k2', 'reading', '[3~4] Choose the main idea and the reason', [question('p2', 2)]),
      ],
      keys: { p1: { rightAnswer: 1, explanation: '' }, p2: { rightAnswer: 1, explanation: '' } },
    }
    const steps = buildMicroSprint([similar], [], { skill: 'reading', count: 5, focusInstruction: '[7~8] Choose the main idea' }, NOW_MS)
    expect(steps.map((step) => step.step.question.ref)).toEqual(['p1'])
  })

  it('puts mistakes of the focus type first within that type', () => {
    const steps = buildMicroSprint([source], [mistake('m3', 'q3')], { skill: 'reading', count: 5, focusInstruction: 'Choose the main idea.' }, NOW_MS)
    expect(steps.map((step) => [step.step.question.ref, step.reason])).toEqual([
      ['q3', 'due_mistake'],
      ['q4', 'focus'],
    ])
  })

  it('does not rank by the vault when mistakes are not prioritized, but still links the vault entry', () => {
    const steps = buildMicroSprint([source], [mistake('m3', 'q3')], { prioritizeMistakes: false, count: 5 }, NOW_MS)
    expect(steps.every((step) => step.reason === 'practice')).toBe(true)
    expect(steps.find((step) => step.step.question.ref === 'q3')?.mistakeId ?? 'm3').toBe('m3')
  })

  it('grades answers and summarizes the sprint', () => {
    const steps = buildMicroSprint([source], [mistake('m3', 'q3')], { skill: 'reading', count: 3 }, NOW_MS)
    const byRef = new Map(steps.map((step) => [step.step.question.ref, step]))
    const q3 = byRef.get('q3')
    const q4 = byRef.get('q4')
    if (q3 === undefined || q4 === undefined) throw new Error('missing steps')
    expect(gradeSprintAnswer(q3, 3)).toBe(true)
    expect(gradeSprintAnswer(q4, 'Busan')).toBe(false)
    expect(gradeSprintAnswer(q4, 'Seoul')).toBe(true)
    const answers = { [sprintStepKey(q3)]: { value: 3, checked: true, correct: true }, [sprintStepKey(q4)]: { value: 'x', checked: true, correct: false } }
    expect(summarizeMicroSprint(steps, answers)).toEqual({ total: 3, answered: 2, correct: 1, accuracyPercent: 50, mistakesReviewed: 1, mistakesCorrect: 1 })
  })

  it('normalizes instructions without their number range', () => {
    expect(normalizeInstruction('[5~6]  Put the  Sentences in order.')).toBe('put the sentences in order.')
  })
})

describe('a targeted micro sprint', () => {
  const other: DownloadedExamSource = { ...source, versionId: 'v2', examId: 'e2', examTitle: 'Exam 2' }

  it('takes exactly the drill questions of its version in the drill order', () => {
    const plan = planMicroSprint([other, source], [], { versionId: 'v1', refs: ['q5', 'q1', 'q3'], skill: 'reading', count: 1 }, NOW_MS)
    expect(plan.targetMissing).toBe(false)
    expect(plan.steps.map((step) => `${step.versionId}:${step.step.question.ref}`)).toEqual(['v1:q5', 'v1:q1', 'v1:q3'])
  })

  it('says the target is missing instead of showing another exam when its version is not downloaded', () => {
    expect(planMicroSprint([other], [], { versionId: 'v1', refs: ['q1', 'q2'] }, NOW_MS)).toEqual({ steps: [], targetMissing: true })
    expect(planMicroSprint([other], [], { versionId: 'v1', questionRef: 'q1' }, NOW_MS)).toEqual({ steps: [], targetMissing: true })
    expect(planMicroSprint([source], [], { versionId: 'v1', questionRef: 'q9' }, NOW_MS)).toEqual({ steps: [], targetMissing: true })
  })

  it('refuses a partial drill when any requested question is missing or has no key', () => {
    expect(planMicroSprint([source], [], { versionId: 'v1', refs: ['q1', 'q9'] }, NOW_MS)).toEqual({ steps: [], targetMissing: true })
    expect(planMicroSprint([source], [], { versionId: 'v1', refs: ['q1', 'q6'] }, NOW_MS)).toEqual({ steps: [], targetMissing: true })
    const twice = planMicroSprint([source], [], { versionId: 'v1', refs: ['q3', 'q1', 'q3'] }, NOW_MS)
    expect(twice.steps.map(sprintStepKey)).toEqual(['v1:q3', 'v1:q1'])
  })

  it('keeps a deep-link question of another skill than the chosen tab', () => {
    const plan = planMicroSprint([source], [], { versionId: 'v1', questionRef: 'q1', skill: 'reading', count: 3 }, NOW_MS)
    expect(plan.targetMissing).toBe(false)
    expect(plan.steps.map(sprintStepKey)[0]).toBe('v1:q1')
    expect(plan.steps.slice(1).every((step) => step.step.group.skill === 'reading')).toBe(true)
  })

  it('puts a found deep-link question first and fills the rest as before', () => {
    const plan = planMicroSprint([other, source], [], { versionId: 'v1', questionRef: 'q2', count: 3 }, NOW_MS)
    expect(plan.targetMissing).toBe(false)
    expect(plan.steps[0] && sprintStepKey(plan.steps[0])).toBe('v1:q2')
    expect(plan.steps).toHaveLength(3)
    expect(planMicroSprint([source], [], { count: 2 }, NOW_MS)).toMatchObject({ targetMissing: false, steps: [{}, {}] })
  })
})
