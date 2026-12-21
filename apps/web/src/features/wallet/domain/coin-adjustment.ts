export const COIN_ADJUST_MAX = 1_000_000
export const COIN_REASON_MAX = 300

export type CoinDirection = 'credit' | 'debit'

export interface CoinAdjustmentDraft {
  direction: CoinDirection
  amount: string
  reason: string
}

export type CoinAdjustmentProblem = 'amount_required' | 'amount_invalid' | 'amount_too_large' | 'reason_required' | 'reason_too_long' | 'over_balance'

export type CoinAdjustmentCheck = { ok: true; delta: number; reason: string } | { ok: false; problems: readonly CoinAdjustmentProblem[] }

export function checkCoinAdjustment(draft: CoinAdjustmentDraft, balance: number): CoinAdjustmentCheck {
  const problems: CoinAdjustmentProblem[] = []
  const amountText = draft.amount.trim()
  let amount = 0
  if (amountText === '') {
    problems.push('amount_required')
  } else if (!/^\d+$/.test(amountText)) {
    problems.push('amount_invalid')
  } else {
    amount = Number(amountText)
    if (amount === 0) problems.push('amount_invalid')
    else if (amount > COIN_ADJUST_MAX) problems.push('amount_too_large')
    else if (draft.direction === 'debit' && amount > balance) problems.push('over_balance')
  }
  const reason = draft.reason.trim()
  if (reason === '') problems.push('reason_required')
  else if (reason.length > COIN_REASON_MAX) problems.push('reason_too_long')
  if (problems.length > 0) return { ok: false, problems }
  return { ok: true, delta: draft.direction === 'credit' ? amount : -amount, reason }
}
