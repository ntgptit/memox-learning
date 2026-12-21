import { ChevronLeftIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

export const SETTINGS_PAGE_SHELL = 'relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16'

export interface SettingsStageProps {
  title: string
  eyebrow?: string
  subtitle?: string
  backLink?: boolean
  compact?: boolean
  actions?: ReactNode
  tray?: ReactNode
  className?: string
}

export function SettingsStage({
  title,
  eyebrow,
  subtitle,
  backLink = false,
  compact = false,
  actions,
  tray,
  className,
}: SettingsStageProps) {
  const t = useT()
  const hasTray = tray !== undefined && tray !== null && tray !== false
  return (
    <div className={cn('relative mx-auto w-full max-w-312 md:px-6 md:pt-4', className)}>
      <section
        data-part="band"
        className={cn(
          'dark scheme-stage overflow-x-clip bg-stage rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl',
          hasTray
            ? 'px-4 pt-4 pb-8 md:px-10 md:pt-8 md:pb-12'
            : compact
              ? 'px-4 py-4 md:px-10 md:py-6'
              : 'px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-8',
        )}
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-6">
          <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-2">
            {backLink ? (
              <AppLink
                to="/settings"
                data-part="more"
                className="hidden min-h-11 w-fit items-center gap-1 rounded-lg text-muted-foreground type-label motion-safe:transition-colors hover:text-foreground md:inline-flex"
              >
                <ChevronLeftIcon aria-hidden="true" className="size-4" />
                {t('nav.settings')}
              </AppLink>
            ) : null}
            {eyebrow === undefined ? null : (
              <p className="w-fit rounded-full border border-border bg-card px-3 py-1 text-muted-foreground type-label">
                {eyebrow}
              </p>
            )}
            <h1
              data-part="h1"
              aria-label={title}
              className={cn(
                'text-balance text-foreground',
                compact ? 'type-title' : 'type-display max-md:sr-only',
              )}
            >
              {glueLastWord(title)}
            </h1>
            {subtitle === undefined ? null : (
              <p className="text-pretty text-muted-foreground type-lead">{subtitle}</p>
            )}
          </div>
          {actions === undefined ? null : (
            <div className="flex shrink-0 items-center gap-2">{actions}</div>
          )}
        </div>
      </section>
      {hasTray ? (
        <div className="relative mx-4 -mt-6 md:mx-10 md:-mt-10">
          <div className="rounded-4xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:p-5">
            {tray}
          </div>
        </div>
      ) : null}
    </div>
  )
}
