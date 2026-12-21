import { describe, expect, it } from 'vitest'

import { dashboardQueue, dashboardTriage, triageTotal, type QueueInput, type TriageInput } from './dashboard-queue'

const none: QueueInput = { supportWaiting: 0, deviceErrors24h: 0, deviceWarnings24h: 0, examsDraft: 0, accountsDeactivated: 0 }
const quiet: TriageInput = { ...none, questionsInReview: 0, commentsReported: 0, examReportsOpen: 0, ebooksDraft: 0, mediaDraft: 0 }

describe('dashboardQueue', () => {
  it('is empty when nothing waits', () => {
    expect(dashboardQueue(none)).toEqual([])
  })

  it('lists device errors first, then drafts and deactivated accounts', () => {
    const items = dashboardQueue({ ...none, deviceErrors24h: 6, deviceWarnings24h: 11, examsDraft: 2, accountsDeactivated: 2 })
    expect(items.map((item) => item.id)).toEqual(['deviceErrors', 'examsDraft', 'accountsDeactivated'])
    expect(items.map((item) => item.tone)).toEqual(['danger', 'warn', 'neutral'])
    expect(items[0]).toMatchObject({ count: 6, warnings: 11 })
  })

  it('shows the warnings as their own row only when there are no errors', () => {
    expect(dashboardQueue({ ...none, deviceWarnings24h: 3 })).toEqual([{ id: 'deviceWarnings', count: 3, tone: 'warn', area: 'operations', warnings: 0 }])
    expect(dashboardQueue({ ...none, deviceErrors24h: 1, deviceWarnings24h: 3 }).map((item) => item.id)).toEqual(['deviceErrors'])
  })

  it('puts the conversations waiting for an answer right after the device row, as support-chat §7.4 says (UI-A-005)', () => {
    const withErrors = dashboardQueue({ ...none, supportWaiting: 4, deviceErrors24h: 1, deviceWarnings24h: 2, examsDraft: 1, accountsDeactivated: 1 })
    expect(withErrors.map((item) => item.id)).toEqual(['deviceErrors', 'supportWaiting', 'examsDraft', 'accountsDeactivated'])
    expect(withErrors[1]).toMatchObject({ count: 4, tone: 'warn' })
    const warningsOnly = dashboardQueue({ ...none, supportWaiting: 4, deviceWarnings24h: 3, examsDraft: 1 })
    expect(warningsOnly.map((item) => item.id)).toEqual(['deviceWarnings', 'supportWaiting', 'examsDraft'])
  })

  it('leads with the conversations when no device row is shown', () => {
    expect(dashboardQueue({ ...none, supportWaiting: 2, examsDraft: 1 }).map((item) => item.id)).toEqual(['supportWaiting', 'examsDraft'])
  })

  it('leaves out a row with nothing in it', () => {
    expect(dashboardQueue({ ...none, examsDraft: 1 }).map((item) => item.id)).toEqual(['examsDraft'])
  })

  it('keeps to its five rows even when the stats carry the newer counts', () => {
    const stats = { ...quiet, examsDraft: 1, questionsInReview: 3, commentsReported: 2, examReportsOpen: 1, ebooksDraft: 1, mediaDraft: 4 }
    expect(dashboardQueue(stats).map((item) => item.id)).toEqual(['examsDraft'])
  })
})

describe('dashboardTriage', () => {
  it('is empty when nothing waits', () => {
    expect(dashboardTriage(quiet)).toEqual([])
  })

  it('orders every row: device, people waiting, reports to moderate, content to finish, then accounts', () => {
    const all: TriageInput = { supportWaiting: 5, deviceErrors24h: 7, deviceWarnings24h: 12, examsDraft: 2, accountsDeactivated: 3, questionsInReview: 4, commentsReported: 3, examReportsOpen: 6, ebooksDraft: 2, mediaDraft: 9 }
    const items = dashboardTriage(all)
    expect(items.map((item) => item.id)).toEqual(['deviceErrors', 'supportWaiting', 'commentsReported', 'examReportsOpen', 'questionsInReview', 'examsDraft', 'ebooksDraft', 'mediaDraft', 'accountsDeactivated'])
    expect(items.map((item) => item.tone)).toEqual(['danger', 'warn', 'warn', 'warn', 'warn', 'warn', 'neutral', 'neutral', 'neutral'])
    expect(items.map((item) => item.area)).toEqual(['operations', 'people', 'operations', 'operations', 'content', 'content', 'content', 'content', 'people'])
    expect(items[0]).toMatchObject({ count: 7, warnings: 12 })
    expect(items.slice(1).every((item) => item.warnings === 0)).toBe(true)
  })

  it('carries each count and leaves out empty rows', () => {
    const items = dashboardTriage({ ...quiet, commentsReported: 2, mediaDraft: 1 })
    expect(items).toEqual([
      { id: 'commentsReported', count: 2, tone: 'warn', area: 'operations', warnings: 0 },
      { id: 'mediaDraft', count: 1, tone: 'neutral', area: 'content', warnings: 0 },
    ])
  })

  it('shows device warnings as their own row when no error came in', () => {
    expect(dashboardTriage({ ...quiet, deviceWarnings24h: 2, examReportsOpen: 1 }).map((item) => item.id)).toEqual(['deviceWarnings', 'examReportsOpen'])
  })
})

describe('triageTotal', () => {
  it('adds the counts of the rows, not the device warnings carried on the error row', () => {
    expect(triageTotal(dashboardTriage({ ...quiet, deviceErrors24h: 2, deviceWarnings24h: 40, supportWaiting: 3 }))).toBe(5)
    expect(triageTotal([])).toBe(0)
  })
})
