import { CompassIcon, HeadphonesIcon, LayersIcon, PenLineIcon, TrophyIcon, ZapIcon } from 'lucide-react'

import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import { MICRO_SPRINT_SECONDS } from '../domain/micro-sprint'

import { nth } from './use-part-names'
import type { Translate } from './use-exam-text'

export interface MistakeSummary {
  dueCount: number
  total: number
}

export interface ExamHubShortcutsProps {
  mistakeSummary?: MistakeSummary
  beside: boolean
  className?: string
}

function mistakesBody(t: Translate, { dueCount, total }: MistakeSummary): string {
  if (dueCount > 0) return t('exam.hub.quickMistakesDue', { count: dueCount })
  return total > 0 ? t('exam.hub.quickMistakesClear', { total }) : t('exam.hub.quickMistakesEmpty')
}

export function ExamHubShortcuts({ mistakeSummary = { dueCount: 0, total: 0 }, beside, className }: ExamHubShortcutsProps) {
  const t = useT()
  const shortcuts = [
    { to: '/exams/sprint', icon: ZapIcon, tile: 'bg-pillar-exam text-pillar-exam-foreground', title: t('exam.hub.quickSprintTitle'), body: t('exam.hub.quickSprintBody', { minutes: MICRO_SPRINT_SECONDS / 60 }), due: 0 },
    { to: '/exams/mistakes', icon: LayersIcon, tile: 'bg-pillar-vocab text-pillar-vocab-foreground', title: t('exam.hub.quickMistakesTitle'), body: mistakesBody(t, mistakeSummary), due: mistakeSummary.dueCount },
    { to: '/exams/arena', icon: TrophyIcon, tile: 'bg-pillar-award text-pillar-award-foreground', title: t('exam.hub.quickArenaTitle'), body: t('exam.hub.quickArenaBody'), due: 0 },
    { to: '/exams/placement', icon: CompassIcon, tile: 'bg-pillar-progress text-pillar-progress-foreground', title: t('exam.hub.quickPlacementTitle'), body: t('exam.hub.quickPlacementBody'), due: 0 },
    { to: '/exams/writing', icon: PenLineIcon, tile: 'bg-pillar-story text-pillar-story-foreground', title: t('exam.hub.quickWritingTitle'), body: t('exam.hub.quickWritingBody'), due: 0 },
    { to: '/exams/listening', icon: HeadphonesIcon, tile: 'bg-pillar-class text-pillar-class-foreground', title: t('exam.hub.quickListeningTitle'), body: t('exam.hub.quickListeningBody'), due: 0 },
  ] as const
  return (
    <nav aria-label={t('exam.hub.shortcuts')} data-part="quick" className={className}>
      <ul className={cn('grid grid-cols-3 gap-x-2 gap-y-5 md:grid-cols-6 large-type:grid-cols-2 large-type:md:grid-cols-3', beside && 'lg:flex lg:h-full lg:flex-col lg:justify-between lg:gap-y-0 large-type:lg:gap-y-3')}>
        {shortcuts.map(({ to, icon: Icon, tile, title, body, due }, index) => {
          const part = `quick/${nth('q', index)}`
          return (
            <li key={to} className="min-w-0">
              <AppLink to={to} data-part={part} className={cn('group flex flex-col items-center gap-2 rounded-2xl text-center text-foreground', beside && 'lg:min-h-15 lg:flex-row lg:gap-3.5 lg:text-left')}>
                <span aria-hidden="true" data-part={`${part}/ti`} className={cn('relative grid size-13 shrink-0 place-items-center rounded-2xl', beside && 'lg:size-11 lg:rounded-xl', tile)}>
                  <Icon className={cn('size-5.5', beside && 'lg:size-5')} />
                  {due === 0 ? null : (
                    <span className={cn('absolute -top-1.5 -right-2 rounded-full bg-background p-0.5', beside && 'lg:hidden')}>
                      <span data-chip="" className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 type-label text-accent-foreground tabular-nums">{due}</span>
                    </span>
                  )}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span data-part={`${part}/tt`} className={cn('type-label group-hover:text-link', beside && 'lg:type-item')}>{title}</span>
                  <span data-part={`${part}/st`} className={cn('sr-only type-meta text-muted-foreground', beside && 'lg:not-sr-only lg:mt-0.5')}>{glueLastWord(body)}</span>
                </span>
              </AppLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
