import { describe, expect, it } from 'vitest'

import { examTilesFrom, homeAssignment, homeNext, homeNexts, homePlan, type HomeDeck, type HomeResumeSession, type HomeRunningExam } from './home-plan'

const deck = (id: string, dueCount: number, newCount: number, cardCount = dueCount + newCount + 5): HomeDeck => ({ id, name: `Deck ${id}`, dueCount, newCount, cardCount })

describe('the next card', () => {
  it('reviews due cards first, straight into the only deck that has them', () => {
    expect(homeNext([deck('a', 0, 4), deck('b', 7, 2)])).toEqual({ kind: 'review', count: 7, deckCount: 1, target: { kind: 'deck', deckId: 'b' }, decks: [{ id: 'b', name: 'Deck b', count: 7 }] })
  })

  it('opens the Today list when several decks have due cards', () => {
    expect(homeNext([deck('a', 3, 0), deck('b', 7, 2)])).toMatchObject({ kind: 'review', count: 10, deckCount: 2, target: { kind: 'today' } })
  })

  it('learns new cards when nothing is due', () => {
    expect(homeNext([deck('a', 0, 4), deck('b', 0, 6)])).toMatchObject({ kind: 'learn', count: 10, deckCount: 2, target: { kind: 'today' } })
  })

  it('lists the decks with the most due cards first, at most three, a tie in list order', () => {
    const next = homeNext([deck('a', 2, 0), deck('b', 9, 0), deck('c', 2, 0), deck('d', 5, 0), deck('e', 0, 3)])
    expect(next).toMatchObject({ kind: 'review', count: 18, deckCount: 4 })
    expect(next.kind === 'review' && next.decks.map((work) => `${work.id}:${work.count}`)).toEqual(['b:9', 'd:5', 'a:2'])
  })

  it('lists the decks with the most new cards first on the learn slide, at most three, a tie in list order', () => {
    const learn = homeNexts([deck('a', 0, 2), deck('b', 0, 9), deck('c', 0, 2), deck('d', 0, 5), deck('e', 3, 0)]).find((next) => next.kind === 'learn')
    expect(learn).toMatchObject({ kind: 'learn', count: 18, deckCount: 4, target: { kind: 'today' } })
    expect(learn?.kind === 'learn' && learn.decks.map((work) => `${work.id}:${work.count}`)).toEqual(['b:9', 'd:5', 'a:2'])
  })

  it('goes back to a New Learning session left half done before due cards, after a running exam', () => {
    const session: HomeResumeSession = { deckId: 'a', languagePair: null, deckName: 'Deck a', step: 'guess', doneCards: 3, totalCards: 8, learningPercent: 0 }
    expect(homeNext([deck('a', 7, 2)], null, session)).toEqual({ kind: 'resume', session })
    const running: HomeRunningExam = { attemptId: 'x', examTitle: 'Mock 1', mode: 'mock', skill: null, answeredCount: 3, questionCount: 40 }
    expect(homeNext([deck('a', 7, 2)], { openExamCount: 1, closedAttemptCount: 0, running }, session).kind).toBe('exam')
  })

  it('P-Q03: the session on the card carries its percent (the study screen\'s number) untouched, not recomputed from cards', () => {
    const session = { deckId: 'a', languagePair: null, deckName: 'Deck a', step: 'fill', doneCards: 3, totalCards: 8, learningPercent: 40 } as unknown as HomeResumeSession
    const next = homeNext([deck('a', 7, 2)], null, session)
    expect(next).toEqual({ kind: 'resume', session })
    expect(next.kind === 'resume' && (next.session as unknown as { learningPercent: number }).learningPercent).toBe(40)
  })

  it('shows how to start when there is nothing to study', () => {
    expect(homeNext([])).toEqual({ kind: 'start' })
    expect(homeNext([deck('a', 0, 0, 12)])).toEqual({ kind: 'start' })
  })
})

describe('the hero slides', () => {
  const session: HomeResumeSession = { deckId: 'a', languagePair: null, deckName: 'Deck a', step: 'guess', doneCards: 3, totalCards: 8, learningPercent: 30 }
  const running: HomeRunningExam = { attemptId: 'x', examTitle: 'Mock 1', mode: 'mock', skill: null, answeredCount: 3, questionCount: 40 }
  const assignment = { id: 'as1', examId: 'e1', examTitle: 'Đề 1', className: 'Lớp', mode: 'mock' as const, dueAt: null, attemptsLeft: 1 }
  const kinds = (nexts: ReturnType<typeof homeNexts>) => nexts.map((next) => next.kind)

  it('has one slide for each thing to do now, in the order of priority', () => {
    expect(kinds(homeNexts([deck('a', 7, 2)], { openExamCount: 1, closedAttemptCount: 0, running }, session, assignment))).toEqual(['exam', 'resume', 'assignment', 'review', 'learn'])
  })

  it('has a single slide when only one thing applies, and the first slide is the next card', () => {
    expect(kinds(homeNexts([deck('a', 0, 4)]))).toEqual(['learn'])
    expect(kinds(homeNexts([deck('a', 7, 0)]))).toEqual(['review'])
    const plan = homePlan([deck('a', 7, 2)], null, session)
    expect(plan.nexts[0]).toBe(plan.next)
    expect(kinds(plan.nexts)).toEqual(['resume', 'review', 'learn'])
  })

  it('has the first-start slide only when nothing else applies', () => {
    expect(kinds(homeNexts([]))).toEqual(['start'])
    expect(kinds(homeNexts([deck('a', 0, 0, 12)]))).toEqual(['start'])
    expect(kinds(homeNexts([], null, session))).toEqual(['resume'])
  })
})

describe('when the exam area shows (TPK-CLI-01, no switch)', () => {
  const running: HomeRunningExam = { attemptId: 'a1', examTitle: 'Đề 1', mode: 'mock', skill: null, answeredCount: 1, questionCount: 10 }

  it('shows nothing while no exam is open and the learner has taken none', () => {
    expect(examTilesFrom({ openExamCount: 0, closedAttemptCount: 0, running: null })).toBeNull()
  })

  it('shows the tiles while an exam is open, or while the learner has a result or a running attempt', () => {
    expect(examTilesFrom({ openExamCount: 1, closedAttemptCount: 0, running: null })).not.toBeNull()
    expect(examTilesFrom({ openExamCount: 0, closedAttemptCount: 3, running: null })).not.toBeNull()
    expect(examTilesFrom({ openExamCount: 0, closedAttemptCount: 0, running })).not.toBeNull()
  })
})

describe('a class assignment on the home page (BUSINESS_RULES §6i.1)', () => {
  const item = (id: string, overrides = {}) => ({
    id, examId: 'e1', examTitle: `Đề ${id}`, className: 'Lớp', mode: 'mock' as const, dueAt: null as string | null, attemptsLeft: 1 as number | null, status: 'open', countedAttempts: 0, ...overrides,
  })

  it('offers the earliest due one still to do, none when everything is done, not open or out of attempts', () => {
    expect(homeAssignment([item('a', { dueAt: '2026-11-30' }), item('b', { dueAt: '2026-11-20' }), item('c')])?.id).toBe('b')
    expect(homeAssignment([item('a', { countedAttempts: 1 }), item('b', { status: 'scheduled' }), item('c', { attemptsLeft: 0 })])).toBeNull()
  })

  it('keeps the mark of the class ticket that the caller worked out (the home feature does not import classes: import cycle)', () => {
    expect(homeAssignment([item('a', { classMark: '2A' })])?.classMark).toBe('2A')
    expect(homeAssignment([item('a')])?.classMark).toBeUndefined()
  })

  it('comes after a running exam and a session left half done, before due cards', () => {
    const assignment = homeAssignment([item('a')])
    expect(homeNext([deck('d', 5, 0)], null, null, assignment).kind).toBe('assignment')
    expect(homeNext([deck('d', 5, 0)], null, null, null).kind).toBe('review')
    const plan = homePlan([deck('d', 5, 0)], null, null, assignment)
    expect(plan.nexts.map((next) => next.kind)).toEqual(['assignment', 'review'])
  })
})

describe('the order of the hero slides by the cost of waiting (BUSINESS_RULES §6f, Lead 2026-12-11)', () => {
  const session: HomeResumeSession = { deckId: 'a', languagePair: null, deckName: 'Deck a', step: 'guess', doneCards: 3, totalCards: 8, learningPercent: 30 }
  const assignment = { id: 'as1', examId: 'e1', examTitle: 'Đề 1', className: 'Lớp', mode: 'practice' as const, dueAt: null, attemptsLeft: 1 }
  const attempt = (mode: 'mock' | 'practice', skill: 'listening' | null): HomeRunningExam => ({ attemptId: 'x', examTitle: 'Đề', mode, skill, answeredCount: 3, questionCount: 40 })
  const exams = {
    none: null,
    'mock, whole exam': attempt('mock', null),
    'mock, one part': attempt('mock', 'listening'),
    practice: attempt('practice', null),
    'practice, one part': attempt('practice', 'listening'),
  } as const
  const ORDER = ['exam:mock', 'resume', 'assignment', 'review', 'exam:practice', 'learn'] as const
  const label = (next: ReturnType<typeof homeNexts>[number]) => (next.kind === 'exam' ? `exam:${next.attempt.mode}` : next.kind)
  const rows = Object.entries(exams).flatMap(([examName, running]) =>
    [false, true].flatMap((hasResume) =>
      [false, true].flatMap((hasAssignment) =>
        [false, true].flatMap((hasDue) => [false, true].map((hasNew) => ({ examName, running, hasResume, hasAssignment, hasDue, hasNew }))),
      ),
    ),
  )

  it.each(rows)('exam $examName, resume $hasResume, assignment $hasAssignment, due $hasDue, new $hasNew', ({ running, hasResume, hasAssignment, hasDue, hasNew }) => {
    const applies = new Set<string>([
      ...(running === null ? [] : [`exam:${running.mode}`]),
      ...(hasResume ? ['resume'] : []),
      ...(hasAssignment ? ['assignment'] : []),
      ...(hasDue ? ['review'] : []),
      ...(hasNew ? ['learn'] : []),
    ])
    const expected = applies.size === 0 ? ['start'] : ORDER.filter((slide) => applies.has(slide))
    const exam = running === null ? null : { openExamCount: 1, closedAttemptCount: 0, running }
    const decks = [deck('a', hasDue ? 30 : 0, hasNew ? 5 : 0)]
    expect(homeNexts(decks, exam, hasResume ? session : null, hasAssignment ? assignment : null).map(label)).toEqual(expected)
  })

  it('puts a running mock exam first, whole or one part: its clock is running', () => {
    expect(homeNexts([deck('a', 30, 5)], { openExamCount: 1, closedAttemptCount: 0, running: exams['mock, one part'] }, session, assignment).map(label)).toEqual(['exam:mock', 'resume', 'assignment', 'review', 'learn'])
  })

  it('puts a running practice after the due cards and before new cards: it has no clock (M24 defect 6)', () => {
    expect(homeNexts([deck('a', 30, 5)], { openExamCount: 1, closedAttemptCount: 0, running: exams.practice }).map(label)).toEqual(['review', 'exam:practice', 'learn'])
    expect(homeNext([deck('a', 0, 5)], { openExamCount: 1, closedAttemptCount: 0, running: exams.practice }).kind).toBe('exam')
  })
})
