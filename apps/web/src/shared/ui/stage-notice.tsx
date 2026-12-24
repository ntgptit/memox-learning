import { RotateCcwIcon, TriangleAlertIcon, WifiOffIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'

import { HubStageWatermark } from './hub-stage-frame'
import { HUB_STAGE_ACTION, HUB_STAGE_BLOCK, HUB_STAGE_FOOT, HUB_STAGE_LIFT, STAGE_TONE, type StagePageTone } from './hub-stage-variants'
import { CoverIllustration } from './illustration/cover-illustration'
import { EMPTY_STATE_ILLUSTRATION, type EmptyStateWithIllustration } from './illustration/empty-state-illustration'

export type StageNoticeKind = 'plain' | 'error' | 'offline'

export interface StageNoticeProps {
  kind?: StageNoticeKind
  tone?: StagePageTone
  heading?: 'h1' | 'h2'
  title: string
  body: string
  illustration?: EmptyStateWithIllustration
  action?: ReactNode
  onRetry?: () => void
}

const LIVE: Readonly<Record<StageNoticeKind, { role?: 'alert' | 'status'; 'data-state'?: 'error' }>> = {
  plain: {},
  error: { role: 'alert', 'data-state': 'error' },
  offline: { role: 'status' },
}

function NoticeFigure({ kind, illustration }: Pick<StageNoticeProps, 'illustration'> & { kind: StageNoticeKind }) {
  if (illustration !== undefined) {
    return <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION[illustration]} seed={illustration} className="h-auto w-24 md:w-48" />
  }
  const Icon = kind === 'offline' ? WifiOffIcon : TriangleAlertIcon
  return (
    <span className="grid size-16 place-items-center rounded-3xl border border-border bg-card text-muted-foreground md:size-32">
      <Icon className="size-8 md:size-14" />
    </span>
  )
}

function RetryButton({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  return (
    <Button size="lg" onClick={onRetry} data-part="band/btn" data-primary-action="" className={HUB_STAGE_ACTION}>
      <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
      {t('common.retry')}
    </Button>
  )
}

export function StageNotice({ kind = 'plain', tone = 'default', heading: Heading = 'h2', title, body, illustration, action, onRetry }: StageNoticeProps) {
  const titleId = useId()
  const hasFigure = illustration !== undefined || kind !== 'plain'
  const button = onRetry === undefined ? action : <RetryButton onRetry={onRetry} />
  return (
    <div {...LIVE[kind]} className={HUB_STAGE_LIFT}>
      <section aria-labelledby={titleId} data-part="band" className={cn(HUB_STAGE_BLOCK, 'h-full', STAGE_TONE[tone])}>
        <HubStageWatermark />
        <Heading id={titleId} data-part="band/h2" className={cn('relative col-span-2 col-start-1 row-start-1 px-5 pt-5 text-balance type-title md:self-end md:px-10 md:pt-8', hasFigure && 'md:col-span-1 md:pr-0 md:large-type:col-span-2 md:large-type:pr-10')}>
          {title}
        </Heading>
        <div className={cn('relative col-start-1 row-start-2 min-w-0 px-5 pt-2 md:px-10', hasFigure ? 'pr-0 large-type:col-span-2 large-type:pr-5 md:pr-0 md:large-type:pr-10' : 'col-span-2', button === undefined && 'pb-5 md:pb-8')}>
          <p data-part="band/meta" className="max-w-prose type-meta text-muted-foreground md:type-lead">
            {glueLastWord(body)}
          </p>
        </div>
        {hasFigure ? (
          <div aria-hidden="true" data-part="band/scl" className="relative col-start-2 row-start-2 self-center pt-2 pr-5 pl-3 md:row-span-3 md:row-start-1 md:py-8 md:pr-10 md:pl-6 large-type:hidden">
            <NoticeFigure kind={kind} illustration={illustration} />
          </div>
        ) : null}
        {button === undefined ? null : (
          <div data-part="band/foot" className={cn(HUB_STAGE_FOOT, 'row-start-3')}>
            {button}
          </div>
        )}
      </section>
    </div>
  )
}
