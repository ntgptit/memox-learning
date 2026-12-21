import { pairNextStep, type PairPlan } from '../domain/deck-list-model'

export type LibraryStep = 'review' | 'resume' | 'learn'

export interface LibraryTarget {
  key: string
  label: string
  firstLanguageId: number
  secondLanguageId: number
  count: number
}

export interface LibraryPlan {
  dueCount: number
  newCount: number
  step: LibraryStep | null
  targets: LibraryTarget[]
}

function targetOf(plan: PairPlan, count: number): LibraryTarget {
  return { key: plan.key, label: plan.label, firstLanguageId: plan.firstLanguageId, secondLanguageId: plan.secondLanguageId, count }
}

export function libraryPlan(plans: readonly PairPlan[], pairKey: string | null): LibraryPlan {
  const inView = pairKey === null ? plans : plans.filter((plan) => plan.key === pairKey)
  const dueCount = inView.reduce((sum, plan) => sum + plan.dueCount, 0)
  const newCount = inView.reduce((sum, plan) => sum + plan.newCount, 0)
  const step = pairNextStep({ dueCount, newCount, hasOpenRootSession: inView.some((plan) => plan.hasOpenRootSession) })
  const byCount = (a: LibraryTarget, b: LibraryTarget) => b.count - a.count
  const targets =
    step === 'review'
      ? inView.filter((plan) => plan.dueCount > 0).map((plan) => targetOf(plan, plan.dueCount))
      : step === 'resume'
        ? inView.filter((plan) => plan.hasOpenRootSession).map((plan) => targetOf(plan, plan.newCount))
        : step === 'learn'
          ? inView.filter((plan) => plan.newCount > 0).map((plan) => targetOf(plan, plan.newCount))
          : []
  return { dueCount, newCount, step, targets: targets.sort(byCount) }
}
