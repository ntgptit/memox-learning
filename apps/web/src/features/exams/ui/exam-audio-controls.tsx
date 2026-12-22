import { FastForwardIcon, PauseIcon, PlayIcon, RepeatIcon, RewindIcon, RotateCcwIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'
import { Slider } from '@/components/ui/slider'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import { formatClock } from '../domain/exam-clock'

export function ExamAudioTransport({
  canSkip,
  controlSize,
  playVariant = 'default',
  playing,
  ready,
  allowedToPlay,
  onRewind,
  onToggle,
  onForward,
}: {
  canSkip: boolean
  controlSize: 'icon' | 'icon-sm'
  playVariant?: 'default' | 'secondary'
  playing: boolean
  ready: boolean
  allowedToPlay: boolean
  onRewind: () => void
  onToggle: () => void
  onForward: () => void
}) {
  const t = useT()
  return (
    <div className={cn('flex shrink-0 items-center', controlSize === 'icon-sm' ? 'gap-0.5 pointer-coarse:gap-2' : 'gap-1')}>
      {canSkip ? (
        <Button
          variant="quiet"
          size={controlSize}
          aria-label={t('exam.audio.rewind5')}
          onClick={onRewind}
          disabled={!ready}
          className="active:translate-y-0 active:scale-100"
        >
          <RewindIcon aria-hidden="true" />
        </Button>
      ) : null}
      <Button
        variant={playVariant}
        size={controlSize}
        aria-label={playing ? t('exam.audio.pause') : t('exam.audio.play')}
        onClick={onToggle}
        disabled={!ready || (!playing && !allowedToPlay)}
        className="shrink-0 active:translate-y-0 active:scale-100"
      >
        {playing ? <PauseIcon aria-hidden="true" className="fill-current" /> : <PlayIcon aria-hidden="true" className="translate-x-0.5 fill-current" />}
      </Button>
      {canSkip ? (
        <Button
          variant="quiet"
          size={controlSize}
          aria-label={t('exam.audio.forward5')}
          onClick={onForward}
          disabled={!ready}
          className="active:translate-y-0 active:scale-100"
        >
          <FastForwardIcon aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  )
}

export function ExamAudioTrack({
  allowScrub,
  shown,
  total,
  compact,
  hasCompactBadges,
  playLimit,
  playCount,
  allowedToPlay,
  loopBadge,
  offlineReady,
  onSeek,
}: {
  allowScrub: boolean
  shown: number
  total: number
  compact: boolean
  hasCompactBadges: boolean
  playLimit: number | null
  playCount: number
  allowedToPlay: boolean
  loopBadge: string | null
  offlineReady: boolean
  onSeek: (value: number) => void
}) {
  const t = useT()
  const bar =
    allowScrub && total > 0 ? (
      <div className="flex min-h-6 items-center">
        <Slider
          min={0}
          max={total}
          step={0.5}
          value={Math.min(shown, total)}
          aria-label={t('exam.audio.position')}
          onValueChange={(next) => {
            const value = Array.isArray(next) ? (next[0] ?? 0) : next
            onSeek(value)
          }}
        />
      </div>
    ) : (
      <Progress value={total === 0 ? 0 : (shown / total) * 100} size="sm" aria-label={t('exam.audio.position')} />
    )

  if (compact && !hasCompactBadges) {
    const clockWidth = total >= 3600 ? 'w-14' : 'w-11'
    return (
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={cn('shrink-0 text-right text-foreground type-label tabular-nums', clockWidth)}>{formatClock(shown * 1000)}</span>
        <div className="min-w-0 flex-1">{bar}</div>
        <span className={cn('shrink-0 text-left text-muted-foreground type-meta tabular-nums', clockWidth)}>{formatClock(total * 1000)}</span>
      </div>
    )
  }

  return (
    <>
      {bar}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cn('type-meta text-muted-foreground tabular-nums', compact && 'truncate')}>
          {t('exam.audio.positionOf', { position: formatClock(shown * 1000), duration: formatClock(total * 1000) })}
        </span>
        {playLimit === null ? null : (
          <Badge variant={allowedToPlay ? 'secondary' : 'destructive'}>
            {allowedToPlay ? t('exam.audio.playsLeft', { used: playCount, limit: playLimit }) : t('exam.audio.playLimitReached')}
          </Badge>
        )}
        {loopBadge === null ? null : <Badge variant="accent">{loopBadge}</Badge>}
        {offlineReady ? <Badge variant="success">{t('exam.audio.offlineReady')}</Badge> : null}
      </div>
    </>
  )
}

export function ExamAudioTrailing({
  rate,
  rates,
  onRateChange,
  allowLoop,
  loopActive,
  loopLabel,
  onToggleLoop,
  controlSize,
  canStartNewPlay,
  onRestart,
}: {
  rate: number
  rates?: readonly number[]
  onRateChange?: (rate: number) => void
  allowLoop: boolean
  loopActive: boolean
  loopLabel: string
  onToggleLoop: () => void
  controlSize: 'icon' | 'icon-sm'
  canStartNewPlay: boolean
  onRestart: () => void
}) {
  const t = useT()
  return (
    <div className={cn('flex shrink-0 items-center text-muted-foreground', controlSize === 'icon-sm' ? 'gap-0.5 pointer-coarse:gap-2' : 'gap-1')}>
      {onRateChange !== undefined && rates !== undefined && rates.length > 0 ? (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="quiet"
                size="sm"
                aria-label={t('exam.options.rateNow', { rate })}
                className="w-12 justify-center px-0"
              />
            }
          >
            <span className="tabular-nums">{`${rate}×`}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-28">
            <DropdownMenuRadioGroup value={String(rate)} onValueChange={(value: string) => onRateChange(Number(value))}>
              {rates.map((option) => (
                <DropdownMenuRadioItem key={option} value={String(option)}>
                  <span className="tabular-nums">{`${option}×`}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {allowLoop ? (
        <Button variant={loopActive ? 'secondary' : 'quiet'} size={controlSize} aria-label={loopLabel} aria-pressed={loopActive} onClick={onToggleLoop}>
          <RepeatIcon aria-hidden="true" />
        </Button>
      ) : null}
      <Button
        variant="quiet"
        size={controlSize}
        aria-label={t('exam.audio.restart')}
        onClick={onRestart}
        disabled={!canStartNewPlay}
        className="active:translate-y-0 active:scale-100"
      >
        <RotateCcwIcon aria-hidden="true" />
      </Button>
    </div>
  )
}
