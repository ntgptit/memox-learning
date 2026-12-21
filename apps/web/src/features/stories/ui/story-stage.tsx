import type { ReactNode } from 'react'

const STAGE = 'dark scheme-stage overflow-x-clip bg-stage bg-stage-story rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl'

export const STAGE_PILL = 'inline-flex w-fit items-center rounded-full border border-border bg-card px-3 py-1 text-muted-foreground type-label'

export function StoryStage({ part, labelledBy, children }: { part?: string; labelledBy?: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-312 md:px-6 md:pt-4">
      {labelledBy === undefined ? (
        <div data-part={part} className={STAGE}>
          {children}
        </div>
      ) : (
        <section data-part={part} aria-labelledby={labelledBy} className={STAGE}>
          {children}
        </section>
      )}
    </div>
  )
}
