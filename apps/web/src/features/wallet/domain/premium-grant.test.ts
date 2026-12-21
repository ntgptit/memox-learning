import { describe, expect, it } from 'vitest'

import { checkPremiumGrant, checkPremiumRevoke, PREMIUM_GRANT_MAX_DAYS, premiumUntilAfterGrant } from './premium-grant'

describe('checkPremiumGrant (COIN-60, COIN-61)', () => {
  it('turns days into a whole number, with the reason trimmed', () => {
    expect(checkPremiumGrant({ mode: 'days', days: ' 30 ', reason: ' Bù lỗi ' })).toEqual({ ok: true, days: 30, lifetime: false, reason: 'Bù lỗi' })
  })

  it('ignores the days for a lifetime grant', () => {
    expect(checkPremiumGrant({ mode: 'lifetime', days: 'abc', reason: 'Đối tác' })).toEqual({ ok: true, days: null, lifetime: true, reason: 'Đối tác' })
  })

  it('asks for days and a reason', () => {
    expect(checkPremiumGrant({ mode: 'days', days: ' ', reason: '  ' })).toEqual({ ok: false, problems: ['days_required', 'reason_required'] })
  })

  it.each(['0', '-5', '1.5', 'abc', '+5'])('refuses the days %s', (days) => {
    expect(checkPremiumGrant({ mode: 'days', days, reason: 'x' })).toEqual({ ok: false, problems: ['days_invalid'] })
  })

  it('refuses more than 3650 days and a reason over 300 characters', () => {
    expect(PREMIUM_GRANT_MAX_DAYS).toBe(3650)
    expect(checkPremiumGrant({ mode: 'days', days: '3650', reason: 'x' }).ok).toBe(true)
    expect(checkPremiumGrant({ mode: 'days', days: '3651', reason: 'x'.repeat(301) })).toEqual({ ok: false, problems: ['days_too_large', 'reason_too_long'] })
  })
})

describe('checkPremiumRevoke (COIN-63)', () => {
  it('needs a reason of 1 to 300 characters', () => {
    expect(checkPremiumRevoke(' Lạm dụng ')).toEqual({ ok: true, reason: 'Lạm dụng' })
    expect(checkPremiumRevoke('  ')).toEqual({ ok: false, problem: 'reason_required' })
    expect(checkPremiumRevoke('x'.repeat(301))).toEqual({ ok: false, problem: 'reason_too_long' })
  })
})

describe('premiumUntilAfterGrant (COIN-61, COIN-32)', () => {
  const now = new Date('2026-12-12T10:00:00Z')

  it('adds 24 hours per day from now when there is no Premium or it ended', () => {
    expect(premiumUntilAfterGrant(null, 30, now).toISOString()).toBe('2027-01-11T10:00:00.000Z')
    expect(premiumUntilAfterGrant('2026-12-01T00:00:00Z', 1, now).toISOString()).toBe('2026-12-13T10:00:00.000Z')
  })

  it('adds from the current end while Premium still runs', () => {
    expect(premiumUntilAfterGrant('2026-12-20T00:00:00Z', 10, now).toISOString()).toBe('2026-12-30T00:00:00.000Z')
  })
})
