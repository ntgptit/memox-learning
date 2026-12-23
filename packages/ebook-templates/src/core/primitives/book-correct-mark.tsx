import type { ReactNode } from 'react'

/** Marks the right option once the answers are shown. `tick` keeps the words for screen readers, for options inside a sentence. */
export function BookCorrectMark({ label, look = 'words' }: { label: string; look?: 'words' | 'tick' }): ReactNode {
  return (
    <span data-revealed-correct="" className="eb-revealed-answer shrink-0">
      ✓{look === 'tick' ? <span className="sr-only"> {label}</span> : ` ${label}`}
    </span>
  )
}
