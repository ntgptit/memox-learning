import type { ReactNode } from 'react'

export type BookWriteLengthState = 'under' | 'within' | 'over'

export function countWriteChars(value: string): number {
  return Array.from(value).length
}

export function writeLengthState(count: number, minChars?: number, maxChars?: number): BookWriteLengthState {
  if (maxChars !== undefined && count > maxChars) return 'over'
  if (minChars !== undefined && count < minChars) return 'under'
  return 'within'
}

export function BookWriteCounter({
  id,
  state,
  counterText,
  stateText,
}: {
  id: string
  state: BookWriteLengthState
  counterText: string
  stateText: string
}): ReactNode {
  return (
    <div data-write-counter={state} className="eb-write-counter flex justify-end text-xs tabular-nums">
      <span aria-hidden="true">{counterText}</span>
      <span id={id} className="sr-only" aria-live="polite">
        {stateText}
      </span>
    </div>
  )
}
