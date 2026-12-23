import { ClockIcon, LockIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import { dueToneOf, type DueOf } from '../domain/my-classes-page'

import { useDueWords } from './use-due-words'

const CHIP_VARIANT = { soon: 'vocab', later: 'secondary', locked: 'secondary' } as const

export function AssignmentDueChip({ due, withDate = false, part }: { due: DueOf; withDate?: boolean; part?: string }) {
  const words = useDueWords()
  const tone = dueToneOf(due)
  const Icon = tone === 'locked' ? LockIcon : ClockIcon
  return (
    <Badge data-part={part} variant={CHIP_VARIANT[tone]}>
      <Icon data-icon="inline-start" aria-hidden="true" />
      {words.chip(due, withDate)}
    </Badge>
  )
}

const TILE = 'border border-pillar-class-foreground/15 bg-pillar-class text-pillar-class-foreground shadow-xs'

export function AssignmentDateTile({ at, part }: { at: string | null; part?: string }) {
  const words = useDueWords()
  const tile = at === null ? null : words.tile(at)
  return (
    <span data-part={part} aria-hidden="true" className={cn('flex size-13 shrink-0 flex-col items-center justify-center rounded-2xl', TILE)}>
      {tile === null ? (
        <ClockIcon className="size-5" />
      ) : (
        <>
          <span data-part={part === undefined ? undefined : `${part}/b`} className="type-item tabular-nums">{tile.day}</span>
          <span data-part={part === undefined ? undefined : `${part}/span`} className="type-label">{tile.month}</span>
        </>
      )}
    </span>
  )
}

export function AssignmentDateLeaf({ at }: { at: string | null }) {
  const t = useT()
  const words = useDueWords()
  const tile = at === null ? null : words.tile(at)
  return (
    <div data-object="" className="scheme-paper flex w-24 flex-col overflow-hidden rounded-3xl bg-object text-object-foreground shadow-paper-lift md:w-40">
      <span className="bg-pillar-class px-1 py-1.5 text-center type-label text-pillar-class-foreground md:py-2.5 md:type-item">{tile === null ? t('class.myClasses.due.none') : tile.month}</span>
      {tile === null ? (
        <span className="grid place-items-center py-5 md:py-9">
          <ClockIcon className="size-10 md:size-14" />
        </span>
      ) : (
        <span className="grid place-items-center py-3 type-score tabular-nums md:py-6">{tile.day}</span>
      )}
    </div>
  )
}
