import type { AdminCoinPlan, CoinPlanInput } from './coin-plan'

export const COIN_PLAN_PRICE_MAX = 1_000_000
export const COIN_PLAN_DAYS_MAX = 3650
export const COIN_PLAN_NAME_MAX = 80
export const COIN_PLAN_CODE_MAX = 40

export interface CoinPlanDraft {
  id: string | null
  code: string
  name: string
  price: string
  durationDays: string
  isActive: boolean
  sortOrder: string
}

export type CoinPlanProblem = 'code_invalid' | 'name_invalid' | 'price_invalid' | 'duration_invalid' | 'sort_invalid'

export type CoinPlanCheck = { ok: true; input: CoinPlanInput } | { ok: false; problems: readonly CoinPlanProblem[] }

export function emptyCoinPlanDraft(): CoinPlanDraft {
  return { id: null, code: '', name: '', price: '', durationDays: '', isActive: true, sortOrder: '0' }
}

export function draftFromPlan(plan: AdminCoinPlan): CoinPlanDraft {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    price: String(plan.priceCoins),
    durationDays: plan.durationDays === null ? '' : String(plan.durationDays),
    isActive: plan.isActive,
    sortOrder: String(plan.sortOrder),
  }
}

const isWhole = (text: string): boolean => /^\d+$/.test(text)

export function checkCoinPlanDraft(draft: CoinPlanDraft): CoinPlanCheck {
  const problems: CoinPlanProblem[] = []
  const code = draft.code.trim()
  if (!/^[a-z0-9_]+$/.test(code) || code.length > COIN_PLAN_CODE_MAX) problems.push('code_invalid')
  const name = draft.name.trim()
  if (name === '' || name.length > COIN_PLAN_NAME_MAX) problems.push('name_invalid')
  const price = draft.price.trim()
  if (!isWhole(price) || Number(price) < 1 || Number(price) > COIN_PLAN_PRICE_MAX) problems.push('price_invalid')
  const days = draft.durationDays.trim()
  if (days !== '' && (!isWhole(days) || Number(days) < 1 || Number(days) > COIN_PLAN_DAYS_MAX)) problems.push('duration_invalid')
  const sort = draft.sortOrder.trim()
  if (sort !== '' && !/^-?\d+$/.test(sort)) problems.push('sort_invalid')
  if (problems.length > 0) return { ok: false, problems }
  return {
    ok: true,
    input: {
      id: draft.id,
      code,
      name,
      priceCoins: Number(price),
      durationDays: days === '' ? null : Number(days),
      isActive: draft.isActive,
      sortOrder: sort === '' ? 0 : Number(sort),
    },
  }
}
