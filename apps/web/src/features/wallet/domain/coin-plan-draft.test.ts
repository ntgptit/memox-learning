import { describe, expect, it } from 'vitest'

import type { AdminCoinPlan } from './coin-plan'
import { checkCoinPlanDraft, draftFromPlan, emptyCoinPlanDraft, type CoinPlanDraft } from './coin-plan-draft'

const valid: CoinPlanDraft = { id: null, code: 'premium_30d', name: ' Premium 30 days ', price: '100', durationDays: '30', isActive: true, sortOrder: '10' }

describe('checkCoinPlanDraft', () => {
  it('turns a valid form into the input the RPC takes', () => {
    expect(checkCoinPlanDraft(valid)).toEqual({
      ok: true,
      input: { id: null, code: 'premium_30d', name: 'Premium 30 days', priceCoins: 100, durationDays: 30, isActive: true, sortOrder: 10 },
    })
  })

  it('reads an empty duration as lifetime and an empty order as zero', () => {
    expect(checkCoinPlanDraft({ ...valid, durationDays: ' ', sortOrder: '' })).toMatchObject({ ok: true, input: { durationDays: null, sortOrder: 0 } })
  })

  it('names every field that is wrong', () => {
    expect(checkCoinPlanDraft({ ...emptyCoinPlanDraft(), sortOrder: 'x' })).toEqual({ ok: false, problems: ['code_invalid', 'name_invalid', 'price_invalid', 'sort_invalid'] })
  })

  it.each(['Bad Code', 'UPPER', 'a-b', '', 'x'.repeat(41)])('refuses the code %j', (code) => {
    expect(checkCoinPlanDraft({ ...valid, code })).toEqual({ ok: false, problems: ['code_invalid'] })
  })

  it.each(['0', '-1', '1000001', '1.5', ''])('refuses the price %j', (price) => {
    expect(checkCoinPlanDraft({ ...valid, price })).toEqual({ ok: false, problems: ['price_invalid'] })
  })

  it.each(['0', '3651', '2.5', '-3'])('refuses the duration %j', (durationDays) => {
    expect(checkCoinPlanDraft({ ...valid, durationDays })).toEqual({ ok: false, problems: ['duration_invalid'] })
  })

  it('refuses a name over 80 characters', () => {
    expect(checkCoinPlanDraft({ ...valid, name: 'x'.repeat(81) })).toEqual({ ok: false, problems: ['name_invalid'] })
  })
})

describe('draftFromPlan', () => {
  it('fills the form from a plan, lifetime as an empty duration', () => {
    const plan: AdminCoinPlan = { id: 'p1', code: 'premium_lifetime', name: 'Premium lifetime', priceCoins: 3000, durationDays: null, isActive: false, sortOrder: 30, purchaseCount: 2, updatedAt: '2026-11-18T00:00:00Z' }
    expect(draftFromPlan(plan)).toEqual({ id: 'p1', code: 'premium_lifetime', name: 'Premium lifetime', price: '3000', durationDays: '', isActive: false, sortOrder: '30' })
  })
})
