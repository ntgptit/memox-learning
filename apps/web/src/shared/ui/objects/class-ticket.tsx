import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

const STUB = 'bg-pillar-class text-pillar-class-foreground border-pillar-class-foreground/40 shadow-ticket-stub'
const LIFT = 'transition duration-200 ease-out lift:ticket-shadow-lifted motion-safe:lift:-translate-y-1 motion-safe:press:translate-y-0 motion-reduce:transition-none'

export type ClassTicketGround = 'background' | 'muted'

export interface ClassTicketProps {
  code: string
  name: string
  meta: string
  people?: ReactNode
  task?: ReactNode
  ground?: ClassTicketGround
  className?: string
}

export function ClassTicket({ code, name, meta, people, task, className }: ClassTicketProps) {
  return (
    <div data-slot="class-ticket" className={cn('relative flex h-full min-h-43.5 min-w-0 py-3 ticket-shadow', LIFT, className)}>
      <div data-object="" className="scheme-paper ticket-notches flex min-w-0 flex-1 rounded-3xl border border-object-ticket-line border-t-object bg-object text-object-foreground shadow-ticket-paper">
        <div className={cn('grid w-18 shrink-0 place-items-center rounded-l-3xl border-r-2 border-dashed md:w-24', STUB)}>
          <span className="type-object-code">{code}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-3.5 py-3.5 md:px-5 md:py-4.5">
          <p className="line-clamp-2 type-item">{name}</p>
          <p className="truncate text-object-muted-foreground type-meta">{meta}</p>
          {people === undefined ? null : <div className="mt-0.5 flex items-center gap-2.5">{people}</div>}
          {task === undefined ? null : (
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5 border-t border-object-ticket-line pt-2 text-object-muted-foreground type-meta">{task}</div>
          )}
        </div>
      </div>
    </div>
  )
}
