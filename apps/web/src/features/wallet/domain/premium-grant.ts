export const PREMIUM_GRANT_MAX_DAYS = 3650
export const PREMIUM_REASON_MAX = 300

const DAY_MS = 24 * 60 * 60 * 1000

export type PremiumGrantMode = 'days' | 'lifetime'

export interface PremiumGrantDraft {
  mode: PremiumGrantMode
  days: string
  reason: string
}

export type PremiumGrantProblem = 'days_required' | 'days_invalid' | 'days_too_large' | 'reason_required' | 'reason_too_long'

export type PremiumGrantCheck = { ok: true; days: number | null; lifetime: boolean; reason: string } | { ok: false; problems: readonly PremiumGrantProblem[] }

export type PremiumReasonProblem = 'reason_required' | 'reason_too_long'

export type PremiumRevokeCheck = { ok: true; reason: string } | { ok: false; problem: PremiumReasonProblem }

function reasonProblem(reason: string): PremiumReasonProblem | null {
  if (reason === '') return 'reason_required'
  if (reason.length > PREMIUM_REASON_MAX) return 'reason_too_long'
  return null
}

function daysProblem(text: string): PremiumGrantProblem | null {
  if (text === '') return 'days_required'
  if (!/^\d+$/.test(text) || Number(text) === 0) return 'days_invalid'
  if (Number(text) > PREMIUM_GRANT_MAX_DAYS) return 'days_too_large'
  return null
}

export function checkPremiumGrant(draft: PremiumGrantDraft): PremiumGrantCheck {
  const lifetime = draft.mode === 'lifetime'
  const daysText = draft.days.trim()
  const reason = draft.reason.trim()
  const problems = [lifetime ? null : daysProblem(daysText), reasonProblem(reason)].filter((problem) => problem !== null)
  if (problems.length > 0) return { ok: false, problems }
  return { ok: true, days: lifetime ? null : Number(daysText), lifetime, reason }
}

export function checkPremiumRevoke(reasonText: string): PremiumRevokeCheck {
  const reason = reasonText.trim()
  const problem = reasonProblem(reason)
  return problem === null ? { ok: true, reason } : { ok: false, problem }
}

export function premiumUntilAfterGrant(premiumUntil: string | null, days: number, now: Date): Date {
  const current = premiumUntil === null ? 0 : new Date(premiumUntil).getTime()
  return new Date(Math.max(now.getTime(), current) + days * DAY_MS)
}
