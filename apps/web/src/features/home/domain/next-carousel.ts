export type ReadingDirection = 'ltr' | 'rtl'

export type SlideStep = -1 | 0 | 1

const DRAG_SHARE = 0.2
const FLICK_SPEED = 500
const EDGE_RESISTANCE = 3

export function keySlideStep(key: string, direction: ReadingDirection): SlideStep {
  const forward = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const backward = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
  if (key === forward) return 1
  if (key === backward) return -1
  return 0
}

export function clampSlide(index: number, count: number): number {
  if (count <= 0) return 0
  return Math.min(count - 1, Math.max(0, index))
}

function stepOfTravel(travel: number, direction: ReadingDirection): SlideStep {
  if (travel === 0) return 0
  const towardsEnd = direction === 'rtl' ? travel < 0 : travel > 0
  return towardsEnd ? -1 : 1
}

export interface SettleInput {
  index: number
  count: number
  offset: number
  velocity: number
  width: number
  direction: ReadingDirection
}

export function settledSlide({ index, count, offset, velocity, width, direction }: SettleInput): number {
  const dragStep = stepOfTravel(offset, direction)
  const isLong = Math.abs(offset) > width * DRAG_SHARE
  const isFlick = Math.abs(velocity) > FLICK_SPEED && stepOfTravel(velocity, direction) === dragStep
  if (dragStep === 0 || !(isLong || isFlick)) return clampSlide(index, count)
  return clampSlide(index + dragStep, count)
}

export function dragOffset({ offset, index, count, direction }: { offset: number; index: number; count: number; direction: ReadingDirection }): number {
  const step = stepOfTravel(offset, direction)
  const target = index + step
  if (step !== 0 && target !== clampSlide(target, count)) return offset / EDGE_RESISTANCE
  return offset
}

export function deckBarPercent(count: number, largest: number): number {
  if (largest <= 0 || count <= 0) return 0
  return Math.min(100, Math.round((100 * count) / largest))
}

const DAY_MS = 24 * 60 * 60 * 1000

export function isDueSoon(dueAt: string | null, now: Date): boolean {
  if (dueAt === null) return false
  const due = Date.parse(dueAt)
  return !Number.isNaN(due) && due - now.getTime() < DAY_MS
}
