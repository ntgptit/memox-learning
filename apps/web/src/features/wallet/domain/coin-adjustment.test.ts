import { describe, expect, it } from 'vitest'

import { checkCoinAdjustment, COIN_ADJUST_MAX, COIN_REASON_MAX } from './coin-adjustment'

describe('checkCoinAdjustment', () => {
  it('turns a credit into a positive delta and a debit into a negative one, with the reason trimmed', () => {
    expect(checkCoinAdjustment({ direction: 'credit', amount: '50', reason: ' Chuyển khoản ' }, 0)).toEqual({ ok: true, delta: 50, reason: 'Chuyển khoản' })
    expect(checkCoinAdjustment({ direction: 'debit', amount: '20', reason: 'Nạp nhầm' }, 20)).toEqual({ ok: true, delta: -20, reason: 'Nạp nhầm' })
  })

  it('asks for an amount and a reason', () => {
    expect(checkCoinAdjustment({ direction: 'credit', amount: ' ', reason: '  ' }, 0)).toEqual({ ok: false, problems: ['amount_required', 'reason_required'] })
  })

  it.each(['0', '-5', '1.5', '1e3', 'abc', '+5'])('refuses the amount %s', (amount) => {
    expect(checkCoinAdjustment({ direction: 'credit', amount, reason: 'x' }, 0)).toEqual({ ok: false, problems: ['amount_invalid'] })
  })

  it('refuses more than the cap in one go, for a credit and a debit', () => {
    const amount = String(COIN_ADJUST_MAX + 1)
    expect(checkCoinAdjustment({ direction: 'credit', amount, reason: 'x' }, 0)).toEqual({ ok: false, problems: ['amount_too_large'] })
    expect(checkCoinAdjustment({ direction: 'debit', amount, reason: 'x' }, 5_000_000)).toEqual({ ok: false, problems: ['amount_too_large'] })
    expect(checkCoinAdjustment({ direction: 'credit', amount: String(COIN_ADJUST_MAX), reason: 'x' }, 0)).toMatchObject({ ok: true, delta: COIN_ADJUST_MAX })
  })

  it('refuses a debit over the balance the screen read, but not a credit', () => {
    expect(checkCoinAdjustment({ direction: 'debit', amount: '11', reason: 'x' }, 10)).toEqual({ ok: false, problems: ['over_balance'] })
    expect(checkCoinAdjustment({ direction: 'credit', amount: '11', reason: 'x' }, 10)).toMatchObject({ ok: true })
  })

  it('refuses a reason longer than the server takes', () => {
    expect(checkCoinAdjustment({ direction: 'credit', amount: '1', reason: 'x'.repeat(COIN_REASON_MAX + 1) }, 0)).toEqual({ ok: false, problems: ['reason_too_long'] })
    expect(checkCoinAdjustment({ direction: 'credit', amount: '1', reason: 'x'.repeat(COIN_REASON_MAX) }, 0)).toMatchObject({ ok: true })
  })
})
