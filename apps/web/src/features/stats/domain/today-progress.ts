export type TodayProgressState =
  | 'no-decks'
  | 'idle'
  | 'not-started'
  | 'in-progress'
  | 'completed'

export interface TodayProgress {
  state: TodayProgressState
  done: number
  due: number
  total: number
  percent: number | null
}

export function todayProgress(input: { done: number; due: number; hasCards: boolean }): TodayProgress {
  const done = Math.max(0, Math.trunc(input.done))
  const due = Math.max(0, Math.trunc(input.due))
  const total = done + due
  const base = { done, due, total }
  if (!input.hasCards && total === 0) return { ...base, state: 'no-decks', percent: null }
  if (total === 0) return { ...base, state: 'idle', percent: null }
  if (done === 0) return { ...base, state: 'not-started', percent: 0 }
  if (due === 0) return { ...base, state: 'completed', percent: 100 }
  return { ...base, state: 'in-progress', percent: Math.min(99, Math.floor((100 * done) / total)) }
}
