import type { StudySessionStatus } from './session-revision'
import type { NewLearningState } from './session-state'

export interface OwnSessionStamp {
  revision: number
  state: NewLearningState
}

export interface ObservedSessionStamp {
  revision: number
  status: StudySessionStatus
  state: NewLearningState
}

export function classifySessionChange(own: OwnSessionStamp, observed: ObservedSessionStamp | null): 'own' | 'foreign' | 'finished' {
  if (observed === null || observed.status === 'completed') return 'finished'
  if (observed.revision > own.revision) return 'foreign'
  if (observed.revision === own.revision && !sameValue(observed.state, own.state)) return 'foreign'
  return 'own'
}

export function sameValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) return false
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((item, index) => sameValue(item, right[index]))
  }
  const leftKeys = Object.keys(left)
  const rightRecord = right as Record<string, unknown>
  return leftKeys.length === Object.keys(right).length && leftKeys.every((key) => key in rightRecord && sameValue((left as Record<string, unknown>)[key], rightRecord[key]))
}
