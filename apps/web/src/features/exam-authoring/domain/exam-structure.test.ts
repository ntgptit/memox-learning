import { describe, expect, it } from 'vitest'

import { activationProblems, bandProblems, blueprintSteps, sectionProblems, sectionTotals, toMinutes, toSeconds } from './exam-structure'

const listening = { skill: 'listening' as const, questionCount: 30, durationSeconds: 2400, maxScore: 100 }
const reading = { skill: 'reading' as const, questionCount: 40, durationSeconds: 3600, maxScore: 100 }

describe('sections', () => {
  it('sums questions, points and time', () => {
    expect(sectionTotals([listening, reading])).toEqual({ questions: 70, score: 200, seconds: 6000 })
    expect(sectionTotals([])).toEqual({ questions: 0, score: 0, seconds: 0 })
  })

  it('needs a section, one per skill, and numbers above zero', () => {
    expect(sectionProblems([listening, reading])).toEqual([])
    expect(sectionProblems([])).toEqual(['empty'])
    expect(sectionProblems([listening, listening])).toEqual(['duplicateSkill'])
    expect(sectionProblems([{ ...listening, questionCount: 0 }])).toEqual(['number'])
  })
})

describe('bands', () => {
  it('accepts a scale that starts at 0 and rises with the level', () => {
    expect(bandProblems([{ level: 1, minTotal: 0 }, { level: 2, minTotal: 100 }], 200)).toEqual([])
  })

  it('flags an empty scale, a repeated level, a level that does not rise, no start at 0 and a score past the total', () => {
    expect(bandProblems([], 200)).toEqual(['empty'])
    expect(bandProblems([{ level: 1, minTotal: 0 }, { level: 1, minTotal: 50 }], null)).toEqual(['duplicateLevel'])
    expect(bandProblems([{ level: 1, minTotal: 50 }, { level: 2, minTotal: 40 }], null)).toContain('order')
    expect(bandProblems([{ level: 1, minTotal: 10 }, { level: 2, minTotal: 40 }], null)).toEqual(['start'])
    expect(bandProblems([{ level: 1, minTotal: 0 }, { level: 2, minTotal: 300 }], 200)).toEqual(['beyondTotal'])
  })
})

describe('activation', () => {
  it('lists what stops a draft from being activated, and nothing when it is ready', () => {
    expect(activationProblems([], [])).toEqual(['empty', 'empty'])
    expect(activationProblems([listening], [{ level: 1, minTotal: 0 }, { level: 2, minTotal: 90 }])).toEqual([])
  })
})

describe('steps and units', () => {
  it('moves forward only', () => {
    expect(blueprintSteps('draft')).toEqual([{ to: 'active' }])
    expect(blueprintSteps('active')).toEqual([{ to: 'retired' }])
    expect(blueprintSteps('retired')).toEqual([])
  })

  it('converts between minutes and seconds', () => {
    expect(toMinutes(2400)).toBe(40)
    expect(toSeconds(40)).toBe(2400)
  })
})
