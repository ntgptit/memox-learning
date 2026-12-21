import { describe, expect, it } from 'vitest'

import { classifyHeatmapSeverity, dueAtOfDay, heatmapCells, pickRemediationRefs, summarizeClassHeatmap, type HeatmapQuestion } from './class-heatmap'

function question(ref: string, number: number, wrongRate: number, skill = 'reading', versionId = 'v1', attemptCount = 10): HeatmapQuestion {
  return { versionId, ref, number, skill, attemptCount, wrongCount: Math.round(wrongRate * attemptCount), blankCount: 0, wrongRate }
}

const QUESTIONS = [question('q3', 3, 0.4), question('q1', 1, 0.9, 'listening'), question('q2', 2, 0.1, 'listening'), question('q4', 4, 0.6), question('q9', 9, 0.95, 'reading', 'v2')]

describe('heatmap severity', () => {
  it('is critical from 60% wrong, watch from 35%, solid below', () => {
    expect(classifyHeatmapSeverity(1)).toBe('critical')
    expect(classifyHeatmapSeverity(0.6)).toBe('critical')
    expect(classifyHeatmapSeverity(0.59)).toBe('watch')
    expect(classifyHeatmapSeverity(0.35)).toBe('watch')
    expect(classifyHeatmapSeverity(0.3499)).toBe('solid')
    expect(classifyHeatmapSeverity(0)).toBe('solid')
  })

  it('lays the cells out by version and number', () => {
    expect(heatmapCells(QUESTIONS).map((cell) => `${cell.ref}:${cell.severity}`)).toEqual(['q1:critical', 'q2:solid', 'q3:watch', 'q4:critical', 'q9:critical'])
  })
})

describe('remediation picks', () => {
  it('take the most missed questions of the worst version first', () => {
    expect(pickRemediationRefs(QUESTIONS)).toEqual({ versionId: 'v2', refs: ['q9'] })
    expect(pickRemediationRefs(QUESTIONS, { versionId: 'v1' })).toEqual({ versionId: 'v1', refs: ['q1', 'q4', 'q3'] })
  })

  it('keep to critical questions, a limit, and questions someone answered', () => {
    expect(pickRemediationRefs(QUESTIONS, { versionId: 'v1', includeWatch: false })).toEqual({ versionId: 'v1', refs: ['q1', 'q4'] })
    expect(pickRemediationRefs(QUESTIONS, { versionId: 'v1', limit: 1 })).toEqual({ versionId: 'v1', refs: ['q1'] })
    expect(pickRemediationRefs(QUESTIONS, { versionId: 'v1', limit: 0 })?.refs).toHaveLength(1)
    expect(pickRemediationRefs([question('q1', 1, 1, 'reading', 'v1', 0)])).toBeNull()
  })

  it('give nothing when the class is solid', () => {
    expect(pickRemediationRefs([question('q2', 2, 0.1)])).toBeNull()
    expect(pickRemediationRefs([])).toBeNull()
  })
})

describe('the class summary', () => {
  it('counts each severity and finds the weakest skill', () => {
    expect(summarizeClassHeatmap(QUESTIONS)).toEqual({
      questionCount: 5, critical: 3, watch: 1, solid: 1, averageWrongRate: 0.59, weakestSkill: 'reading',
      skills: [{ skill: 'reading', questionCount: 3, averageWrongRate: 0.65 }, { skill: 'listening', questionCount: 2, averageWrongRate: 0.5 }],
    })
  })

  it('is empty without questions', () => {
    expect(summarizeClassHeatmap([])).toEqual({ questionCount: 0, critical: 0, watch: 0, solid: 0, averageWrongRate: 0, weakestSkill: null, skills: [] })
  })
})

describe('dueAtOfDay', () => {
  it('ends the chosen local day, inclusive', () => {
    const iso = dueAtOfDay('2026-12-24')
    expect(iso).not.toBeNull()
    const due = new Date(iso!)
    expect([due.getFullYear(), due.getMonth(), due.getDate(), due.getHours(), due.getMinutes(), due.getSeconds()]).toEqual([2026, 11, 24, 23, 59, 59])
  })

  it('reads an empty or impossible day as no due date', () => {
    expect(dueAtOfDay('')).toBeNull()
    expect(dueAtOfDay('  ')).toBeNull()
    expect(dueAtOfDay('2026-02-30')).toBeNull()
    expect(dueAtOfDay('soon')).toBeNull()
  })
})
