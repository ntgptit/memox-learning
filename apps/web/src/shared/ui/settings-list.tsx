import { ChevronRightIcon, type LucideIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

import { SETTINGS_ROW } from './settings-row-variants'

const TILE_TONE = {
  vocab: 'bg-pillar-vocab text-pillar-vocab-foreground',
  exam: 'bg-pillar-exam text-pillar-exam-foreground',
  story: 'bg-pillar-story text-pillar-story-foreground',
  class: 'bg-pillar-class text-pillar-class-foreground',
  progress: 'bg-pillar-progress text-pillar-progress-foreground',
  award: 'bg-pillar-award text-pillar-award-foreground',
  gray: 'bg-secondary text-muted-foreground',
} as const

export type SettingsTileTone = keyof typeof TILE_TONE


export function SettingsGroupLabel({ className, ...props }: ComponentProps<'h2'>) {
  return <h2 data-slot="settings-group-label" className={cn('mt-7 mb-2.5 type-label text-muted-foreground', className)} {...props} />
}

export function SettingsGroup({ className, ...props }: ComponentProps<'ul'>) {
  return <ul data-slot="settings-group" className={cn('flex flex-col divide-y divide-border overflow-hidden rounded-box border border-border bg-card', className)} {...props} />
}

export function SettingsRow({ className, ...props }: ComponentProps<'li'>) {
  return <li data-slot="settings-row" className={cn(SETTINGS_ROW, className)} {...props} />
}

export function SettingsRowItem({ className, ...props }: ComponentProps<'li'>) {
  return <li data-slot="settings-row-item" className={cn('flex', className)} {...props} />
}

export function SettingsRowIcon({ icon: Icon, tone = 'gray', className }: { icon: LucideIcon; tone?: SettingsTileTone; className?: string }) {
  return (
    <span data-slot="settings-row-icon" aria-hidden="true" className={cn('grid size-11 shrink-0 place-items-center rounded-xl', TILE_TONE[tone], className)}>
      <Icon className="size-5.5" strokeWidth={1.8} />
    </span>
  )
}

export function SettingsRowText({ title, description, titleId, danger = false, className }: { title: ReactNode; description?: ReactNode; titleId?: string; danger?: boolean; className?: string }) {
  return (
    <span data-slot="settings-row-text" className={cn('flex min-w-0 flex-1 flex-col gap-0.5', className)}>
      <span id={titleId} className={cn('type-item text-pretty', danger ? 'text-destructive' : 'text-foreground')}>
        {title}
      </span>
      {description === undefined || description === null ? null : <span className="type-meta text-pretty text-muted-foreground">{description}</span>}
    </span>
  )
}

export function SettingsRowEnd({ className, children, ...props }: ComponentProps<'span'>) {
  return (
    <span data-slot="settings-row-end" className={cn('flex shrink-0 items-center gap-2.5', className)} {...props}>
      {children ?? <ChevronRightIcon aria-hidden="true" className="size-5 text-link" />}
    </span>
  )
}
