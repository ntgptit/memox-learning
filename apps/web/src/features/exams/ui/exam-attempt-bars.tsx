import { ChevronLeftIcon, ChevronRightIcon, ClockIcon, EllipsisIcon, Grid2x2Icon, XIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { StickyBar } from '@/shared/ui'

import type { ClockUrgency } from '../domain/exam-clock'

export interface AttemptMenuProps {
  canClear: boolean
  onClear: () => void
  bookmarked: boolean
  onToggleBookmark: () => void
  onNote: () => void
  hasNote: boolean
  onReport?: () => void
  audio: { autoplay: boolean; onToggleAutoplay: () => void; rate: { next: number; onNext: () => void } | null } | null
  autoAdvance: { checked: boolean; onToggle: () => void } | null
}

export function AttemptMenu(props: AttemptMenuProps) {
  const t = useT()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="quiet" size="icon" aria-label={t('exam.menu.title')} />}>
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-68">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('exam.menu.question')}</DropdownMenuLabel>
          <DropdownMenuCheckboxItem checked={props.bookmarked} onCheckedChange={props.onToggleBookmark}>
            {t('exam.mark.add')}
          </DropdownMenuCheckboxItem>
          <DropdownMenuItem onClick={props.onNote}>{props.hasNote ? t('exam.note.edit') : t('exam.note.add')}</DropdownMenuItem>
          <DropdownMenuItem disabled={!props.canClear} onClick={props.onClear}>
            {t('exam.attempt.clearAnswer')}
          </DropdownMenuItem>
          {props.onReport === undefined ? null : (
            <DropdownMenuItem onClick={props.onReport}>{t('exam.report.action')}</DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        {props.audio === null && props.autoAdvance === null ? null : (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t('exam.menu.options')}</DropdownMenuLabel>
              {props.audio === null ? null : (
                <>
                  <DropdownMenuItem onClick={props.audio.onToggleAutoplay}>{props.audio.autoplay ? t('exam.options.autoplayOff') : t('exam.options.autoplayOn')}</DropdownMenuItem>
                  {props.audio.rate === null ? null : <DropdownMenuItem onClick={props.audio.rate.onNext}>{t('exam.options.rate', { rate: props.audio.rate.next })}</DropdownMenuItem>}
                </>
              )}
              {props.autoAdvance === null ? null : (
                <DropdownMenuCheckboxItem checked={props.autoAdvance.checked} onCheckedChange={props.autoAdvance.onToggle}>
                  {t('exam.options.autoAdvance')}
                </DropdownMenuCheckboxItem>
              )}
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export interface AttemptTopBarProps {
  title: string
  part: string | null
  audio?: ReactNode
  rubyToggle?: ReactNode
  clock: ReactNode
  progress?: number
  progressLabel?: string
  onExit: () => void
  onSubmit: () => void
  submitPrimary: boolean
  submitting: boolean
}

const CLOCK_TONE: Readonly<Record<ClockUrgency, string>> = {
  normal: 'bg-secondary text-foreground',
  soon: 'bg-destructive-muted text-destructive',
  last: 'bg-destructive text-destructive-foreground',
}

export function AttemptClockChip({ text, label, urgency }: { text: string; label: string; urgency: ClockUrgency }) {
  return (
    <span role="timer" aria-label={label} className={cn('inline-flex h-9 min-w-22 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 type-label tabular-nums', CLOCK_TONE[urgency])}>
      <ClockIcon aria-hidden="true" className="size-4 max-md:hidden" />
      {text}
    </span>
  )
}

export function AttemptTopBar({ title, part, audio = null, rubyToggle = null, clock, progress, progressLabel, onExit, onSubmit, submitPrimary, submitting }: AttemptTopBarProps) {
  const t = useT()
  return (
    <StickyBar data-part="xbar" className="border-border/80 bg-background/92 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-360 flex-col gap-2 px-2 py-2 md:px-6 lg:h-15 lg:flex-row lg:items-center lg:gap-4 lg:py-0">
        <div className="flex min-w-0 items-center gap-2 md:gap-4 lg:contents">
          <Button variant="quiet" size="icon" aria-label={t('exam.attempt.exit')} onClick={onExit} className="shrink-0 lg:order-1">
            <XIcon aria-hidden="true" />
          </Button>
          <div className={cn('flex min-w-0 flex-1 items-center gap-2 lg:order-2', audio !== null && 'lg:max-w-72 lg:flex-initial')}>
            <h1 className="truncate type-item text-foreground">{title}</h1>
            {part === null ? null : (
              <Badge variant="secondary" className="shrink-0 max-md:hidden">
                {part}
              </Badge>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2 lg:order-4 lg:ml-auto">
            {rubyToggle}
            {clock}
            <Button variant={submitPrimary ? 'default' : 'outline'} size="sm" onClick={onSubmit} disabled={submitting}>
              {t('exam.attempt.submit')}
            </Button>
          </div>
        </div>
        {audio === null ? null : (
          <div data-part="xbar/audio" className="lg:order-3 lg:mx-auto lg:min-w-0 lg:max-w-140 lg:flex-1">
            {audio}
          </div>
        )}
      </div>
      {progress === undefined ? null : <Progress value={progress} size="xs" aria-label={progressLabel ?? title} className="w-full" />}
    </StickyBar>
  )
}

export interface AttemptFooterProps {
  index: number
  total: number
  canPrevious?: boolean
  canNext?: boolean
  summary: string
  position: string
  onPrevious: () => void
  onNext: () => void
  onPalette: () => void
  previousLabel?: string
  nextLabel?: string
}

export function AttemptFooter({ index, total, canPrevious, canNext, summary, position, onPrevious, onNext, onPalette, previousLabel, nextLabel }: AttemptFooterProps) {
  const t = useT()
  const previous = previousLabel ?? t('exam.attempt.previous')
  const next = nextLabel ?? t('exam.attempt.next')
  const disablePrevious = canPrevious === undefined ? index === 0 : !canPrevious
  const disableNext = canNext === undefined ? index === total - 1 : !canNext
  return (
    <footer data-part="fbar" className="sticky bottom-0 border-t border-border/80 bg-background/92 backdrop-blur-md pb-safe">
      <div className="mx-auto flex w-full max-w-360 items-center justify-between gap-3 px-4 py-3 md:px-6">
        <Button variant="outline" onClick={onPrevious} disabled={disablePrevious} aria-label={previous}>
          <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
          <span className="max-md:sr-only">{previous}</span>
        </Button>
        <div className="flex min-w-0 items-center gap-3">
          <span className="type-meta text-muted-foreground max-md:hidden">{summary}</span>
          <span aria-hidden="true" className="type-meta text-muted-foreground max-lg:hidden">·</span>
          <span className="type-label text-foreground tabular-nums max-lg:hidden">{position}</span>
          <Button variant="outline" onClick={onPalette} aria-label={t('exam.palette.open')} className="lg:hidden">
            <Grid2x2Icon data-icon="inline-start" aria-hidden="true" />
            <span className="tabular-nums">{position}</span>
          </Button>
        </div>
        <Button variant="outline" onClick={onNext} disabled={disableNext} aria-label={next}>
          <span className="max-md:sr-only">{next}</span>
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
    </footer>
  )
}
