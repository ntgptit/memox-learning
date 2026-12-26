import type { ReactNode } from 'react'

/** The number a book prints beside the instruction of an exercise. A kit styles it through `data-exercise-number`. */
export function NumberedPrompt({ number, children }: { number: string | undefined; children: ReactNode }): ReactNode {
  if (number === undefined) return children
  return (
    <div data-numbered-prompt="" className="flex items-start gap-3">
      <span data-exercise-number={number} className="eb-exercise-number shrink-0">
        {number}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
