import { describe, expect, it } from 'vitest'

import { arenaAdmissibleAttempts, arenaPercentile, arenaPhase, arenaRank, buildArenaCertificateData, formatPercentileSummary } from './exam-arena'

const WINDOW = { startsAt: '2026-12-20T10:00:00Z', endsAt: '2026-12-20T12:00:00Z' }

describe('the arena phase', () => {
  it('is scheduled, live, then closed with the time left', () => {
    expect(arenaPhase(WINDOW, new Date('2026-12-20T09:00:00Z'))).toEqual({ status: 'scheduled', msUntilStart: 3_600_000, msUntilEnd: 10_800_000 })
    expect(arenaPhase(WINDOW, new Date('2026-12-20T10:00:00Z'))).toMatchObject({ status: 'live', msUntilStart: 0 })
    expect(arenaPhase(WINDOW, new Date('2026-12-20T12:00:00Z'))).toEqual({ status: 'closed', msUntilStart: 0, msUntilEnd: 0 })
  })

  it('refuses a time it cannot read', () => {
    expect(() => arenaPhase({ startsAt: 'soon', endsAt: WINDOW.endsAt }, new Date())).toThrow(RangeError)
  })
})

describe('rank and percentile', () => {
  it('match the server: ties share a rank, the percentile counts scores at most mine', () => {
    const scores = [8, 4, 8]
    expect(arenaRank(scores, 8)).toBe(1)
    expect(arenaRank(scores, 4)).toBe(3)
    expect(arenaPercentile(scores, 8)).toBe(100)
    expect(arenaPercentile(scores, 4)).toBe(33.3)
    expect(arenaPercentile([], 4)).toBeNull()
  })
})

describe('the percentile summary', () => {
  it('turns a percentile into a top share and a band', () => {
    expect(formatPercentileSummary(100)).toEqual({ percentile: 100, topPercent: 1, band: 'top1' })
    expect(formatPercentileSummary(92.4)).toEqual({ percentile: 92.4, topPercent: 8, band: 'top10' })
    expect(formatPercentileSummary(75)).toMatchObject({ topPercent: 25, band: 'top25' })
    expect(formatPercentileSummary(50)).toMatchObject({ topPercent: 50, band: 'top50' })
    expect(formatPercentileSummary(33.3)).toMatchObject({ topPercent: 67, band: 'rest' })
    expect(formatPercentileSummary(-5)).toMatchObject({ percentile: 0, topPercent: 100 })
    expect(formatPercentileSummary(null)).toBeNull()
    expect(formatPercentileSummary(Number.NaN)).toBeNull()
  })
})

describe('the arena certificate', () => {
  const input = {
    eventTitle: 'Sunday arena', examTitle: 'TOPIK II', displayName: '  Mina ', totalScore: 8, maxScore: 10, rank: 2,
    participantCount: 40, percentile: 95, submittedAt: '2026-12-20T11:30:00Z',
  }

  it('carries the score, rank, band and date of a submitted entry', () => {
    expect(buildArenaCertificateData(input)).toEqual({
      eventTitle: 'Sunday arena', examTitle: 'TOPIK II', holderName: 'Mina', totalScore: 8, maxScore: 10, scorePercent: 80, rank: 2,
      participantCount: 40, percentile: { percentile: 95, topPercent: 5, band: 'top10' }, issuedOn: '2026-12-20',
    })
  })

  it('stays anonymous without a name and is null before a submission', () => {
    expect(buildArenaCertificateData({ ...input, displayName: null })?.holderName).toBeNull()
    expect(buildArenaCertificateData({ ...input, submittedAt: null })).toBeNull()
    expect(buildArenaCertificateData({ ...input, percentile: null })).toBeNull()
    expect(buildArenaCertificateData({ ...input, maxScore: 0 })).toBeNull()
  })
})

describe('the attempts an arena event admits', () => {
  const EVENT = { ...WINDOW, examId: 'x1', versionId: 'v1' }
  const attempt = (attemptId: string, overrides: Partial<Parameters<typeof arenaAdmissibleAttempts>[0][number]> = {}) => ({
    attemptId,
    examId: 'x1',
    versionId: 'v1',
    mode: 'mock' as const,
    skill: null,
    status: 'submitted' as const,
    startedAt: '2026-12-20T10:30:00Z',
    submittedAt: '2026-12-20T11:20:00Z',
    receivedAt: '2026-12-20T10:31:00Z',
    ...overrides,
  })

  it('admits only the first server-received full-paper mock of the version in the window', () => {
    const attempts = [
      attempt('later', { startedAt: '2026-12-20T11:00:00Z', receivedAt: '2026-12-20T11:01:00Z' }),
      attempt('first'),
      attempt('unsynced', { startedAt: '2026-12-20T10:05:00Z', receivedAt: null }),
      attempt('before', { startedAt: '2026-12-20T09:59:00Z', receivedAt: '2026-12-20T09:59:30Z' }),
      attempt('after', { startedAt: '2026-12-20T12:00:00Z', receivedAt: '2026-12-20T12:00:30Z' }),
      attempt('late-submit', { submittedAt: '2026-12-20T12:02:00Z', receivedAt: '2026-12-20T11:02:00Z' }),
      attempt('section', { skill: 'listening', startedAt: '2026-12-20T10:01:00Z', receivedAt: '2026-12-20T10:01:30Z' }),
      attempt('practice', { mode: 'practice', startedAt: '2026-12-20T10:02:00Z', receivedAt: '2026-12-20T10:02:30Z' }),
      attempt('other-version', { versionId: 'v2', startedAt: '2026-12-20T10:03:00Z', receivedAt: '2026-12-20T10:03:30Z' }),
      attempt('other-exam', { examId: 'x2', startedAt: '2026-12-20T10:04:00Z', receivedAt: '2026-12-20T10:04:30Z' }),
    ]
    expect(arenaAdmissibleAttempts(attempts, EVENT).map((item) => item.attemptId)).toEqual(['first'])
  })

  it('orders by server receivedAt with microsecond precision rather than client startedAt', () => {
    const earlierStartLaterReceipt = attempt('dc', { startedAt: '2026-12-20T10:10:00Z', receivedAt: '2026-12-20T10:50:00Z' })
    const laterStartEarlierReceipt = attempt('db', { startedAt: '2026-12-20T10:40:00Z', receivedAt: '2026-12-20T10:42:00Z' })
    expect(arenaAdmissibleAttempts([earlierStartLaterReceipt, laterStartEarlierReceipt], EVENT).map((item) => item.attemptId)).toEqual(['db'])

    const earlierMicro = attempt('dc', { receivedAt: '2026-12-20T10:42:00.123100Z' })
    const laterMicro = attempt('db', { receivedAt: '2026-12-20T10:42:00.123900Z' })
    expect(arenaAdmissibleAttempts([laterMicro, earlierMicro], EVENT).map((item) => item.attemptId)).toEqual(['dc'])
  })

  it('rejects when the first in-window receipt had a pre-opening start instead of advancing to a later attempt', () => {
    const preOpenFirst = attempt('early', { startedAt: '2026-12-20T09:55:00Z', receivedAt: '2026-12-20T10:05:00Z' })
    const later = attempt('second', { startedAt: '2026-12-20T10:10:00Z', receivedAt: '2026-12-20T10:15:00Z' })
    expect(arenaAdmissibleAttempts([preOpenFirst, later], EVENT)).toEqual([])
  })

  it('admits nothing while the first sitting is still running or submitted past the 1m grace', () => {
    expect(arenaAdmissibleAttempts([attempt('running', { status: 'in_progress', submittedAt: null }), attempt('second', { receivedAt: '2026-12-20T11:00:00Z' })], EVENT)).toEqual([])
    expect(arenaAdmissibleAttempts([attempt('late', { submittedAt: '2026-12-20T12:01:01Z' })], EVENT)).toEqual([])
    expect(arenaAdmissibleAttempts([attempt('timed-out', { status: 'expired', submittedAt: '2026-12-20T12:01:00Z' })], EVENT).map((item) => item.attemptId)).toEqual(['timed-out'])
  })
})
