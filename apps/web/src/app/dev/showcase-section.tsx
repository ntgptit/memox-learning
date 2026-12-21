import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

import type { PreviewState } from './preview-state'

export function ShowcaseSection({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} data-showcase-section={id} aria-labelledby={`${id}-title`} className="flex flex-col gap-5 border-t border-border py-10 first:border-t-0">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-title`} className="type-heading">
          {title}
        </h2>
        {note === undefined ? null : <p className="max-w-3xl text-muted-foreground type-meta">{note}</p>}
      </div>
      {children}
    </section>
  )
}

export function Sample({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <figure className={cn('flex min-w-0 flex-col gap-2', className)}>
      <div className="flex min-w-0 flex-wrap items-center gap-3">{children}</div>
      <figcaption className="text-muted-foreground type-meta">{label}</figcaption>
    </figure>
  )
}

export function StateMatrix<Row extends string>({ rows, states, render }: { rows: readonly Row[]; states: readonly PreviewState[]; render: (row: Row, state: PreviewState) => ReactNode }) {
  return (
    <div className="w-full overflow-x-auto pb-2">
      <div role="list" className="flex w-max flex-col gap-3">
        <div className="flex items-center gap-3" aria-hidden="true">
          <span className="w-24 shrink-0" />
          {states.map((state) => (
            <span key={state} className="w-40 shrink-0 text-muted-foreground type-meta">
              {state}
            </span>
          ))}
        </div>
        {rows.map((row) => (
          <div key={row} role="listitem" className="flex items-center gap-3">
            <span className="w-24 shrink-0 text-muted-foreground type-meta">{row}</span>
            {states.map((state) => (
              <div key={state} className="flex w-40 shrink-0 items-center">
                {render(row, state)}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
