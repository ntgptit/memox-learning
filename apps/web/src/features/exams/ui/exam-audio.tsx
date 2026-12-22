import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import { formatClock } from '../domain/exam-clock'
import { canPlayAudio } from '../domain/strict-mock'

import { ExamAudioTrack, ExamAudioTrailing, ExamAudioTransport } from './exam-audio-controls'
import { useAudioPlayCount } from './use-audio-play-count'

export type AudioStatus = 'loading' | 'ready' | 'failed'

export interface ExamAudioProps {
  src: string | undefined
  startSeconds?: number
  resumeSeconds?: number
  rate: number
  rates?: readonly number[]
  onRateChange?: (rate: number) => void
  autoplay: boolean
  paused?: boolean
  unavailable?: boolean
  compact?: boolean
  surface?: 'default' | 'stage'
  playVariant?: 'default' | 'secondary'
  allowScrub?: boolean
  allowLoop?: boolean
  playLimit?: number | null
  playStorageKey?: string
  offlineReady?: boolean
  onRetry?: () => void
  onStatusChange?: (status: AudioStatus) => void
  onDurationReady?: (durationSeconds: number) => void
  onPositionChange?: (seconds: number, immediate: boolean) => void
}

const SKIP_SECONDS = 10

export function ExamAudio(props: ExamAudioProps) {
  const { src, startSeconds = 0, resumeSeconds, rate, rates, onRateChange, autoplay, paused = false, unavailable = false, compact = false, surface = 'default', playVariant = 'default', allowScrub = false, allowLoop = false, playLimit = null, playStorageKey, offlineReady = false, onRetry, onStatusChange, onDurationReady, onPositionChange } = props
  const t = useT()
  const audio = useRef<HTMLAudioElement>(null)
  const [status, setStatus] = useState<AudioStatus>('loading')
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playCount, addPlay] = useAudioPlayCount(playStorageKey)
  const [runActive, setRunActive] = useState(false)
  const [loopA, setLoopA] = useState<number | null>(null)
  const [loopB, setLoopB] = useState<number | null>(null)
  const onStatusChangeRef = useRef(onStatusChange)
  const onDurationReadyRef = useRef(onDurationReady)
  const onPositionChangeRef = useRef(onPositionChange)
  const readyRef = useRef(false)
  const retryPositionRef = useRef<number | null>(null)
  const loopSeekingRef = useRef(false)
  const seekTargetRef = useRef<number | null>(null)
  useEffect(() => {
    onStatusChangeRef.current = onStatusChange
    onDurationReadyRef.current = onDurationReady
    onPositionChangeRef.current = onPositionChange
  })

  const applyLoadedMetadata = (element: HTMLAudioElement) => {
    const mediaDuration = element.duration
    const hasDuration = Number.isFinite(mediaDuration) && mediaDuration > 0
    if (hasDuration) setDuration(mediaDuration)
    if (!readyRef.current) {
      const targetResume = retryPositionRef.current ?? resumeSeconds
      retryPositionRef.current = null
      const finished = hasDuration && targetResume !== undefined && targetResume >= mediaDuration - 1
      const initial = !finished && targetResume !== undefined && targetResume > startSeconds ? targetResume : startSeconds
      if (initial > 0 && element.currentTime < 1) {
        const clamped = hasDuration ? Math.min(initial, mediaDuration) : initial
        element.currentTime = clamped
        setPosition(clamped)
      } else if (element.currentTime > 0) {
        setPosition(element.currentTime)
      }
    }
    element.playbackRate = rate
    readyRef.current = true
    setStatus('ready')
    if (hasDuration) onDurationReadyRef.current?.(Math.max(0, mediaDuration - startSeconds))
  }

  const applyLoadedMetadataRef = useRef(applyLoadedMetadata)
  useEffect(() => {
    applyLoadedMetadataRef.current = applyLoadedMetadata
  })

  useEffect(() => {
    readyRef.current = false
    const element = audio.current
    if (element !== null && element.readyState >= 1) applyLoadedMetadataRef.current(element)
    return () => {
      if (readyRef.current && element !== null && element.currentTime > 0) {
        onPositionChangeRef.current?.(element.currentTime, true)
      }
      readyRef.current = false
    }
  }, [src])

  useEffect(() => {
    if (audio.current !== null) audio.current.playbackRate = rate
  }, [rate, src])

  useEffect(() => {
    if (!paused) return
    const element = audio.current
    if (element === null) return
    if (!element.paused) element.pause()
    if (readyRef.current && element.currentTime > 0) onPositionChangeRef.current?.(element.currentTime, true)
  }, [paused])

  const allowedToPlay = runActive || canPlayAudio(playCount, playLimit)
  const canStartNewPlay = canPlayAudio(playCount, playLimit)

  const consumePlay = (force = false) => {
    if (playLimit === null || (!force && runActive)) return
    setRunActive(true)
    addPlay()
  }

  const seekTo = (nextSeconds: number) => {
    const element = audio.current
    if (element === null) return
    const upper = Number.isFinite(duration) && duration > 0 ? duration : nextSeconds
    const clamped = Math.max(startSeconds, Math.min(upper, nextSeconds))
    seekTargetRef.current = clamped
    element.currentTime = clamped
    setPosition(clamped)
    onPositionChangeRef.current?.(clamped, true)
  }

  const skipBy = (deltaSeconds: number) => {
    const element = audio.current
    if (element === null) return
    seekTo((seekTargetRef.current ?? element.currentTime) + deltaSeconds)
  }

  const restart = () => {
    const element = audio.current
    if (element === null || !canStartNewPlay) return
    const alreadyPlaying = !element.paused
    if (!alreadyPlaying) setRunActive(false)
    seekTargetRef.current = startSeconds
    element.currentTime = startSeconds
    setPosition(startSeconds)
    onPositionChangeRef.current?.(startSeconds, true)
    void element.play().then(
      () => {
        if (alreadyPlaying) consumePlay(true)
      },
      () => setStatus('failed'),
    )
  }

  const retry = () => {
    if (audio.current !== null && audio.current.currentTime > 0) retryPositionRef.current = audio.current.currentTime
    readyRef.current = false
    setStatus('loading')
    onRetry?.()
    if (src !== undefined) audio.current?.load()
  }

  const toggle = () => {
    const element = audio.current
    if (element === null) return
    if (element.paused) {
      if (!allowedToPlay) return
      void element.play().catch(() => setStatus('failed'))
    } else {
      element.pause()
    }
  }

  const toggleLoop = () => {
    if (loopA === null) { setLoopA(Math.max(startSeconds, position)); setLoopB(null); return }
    if (loopB === null) {
      const upper = Number.isFinite(duration) && duration > 0 ? duration : loopA + SKIP_SECONDS
      const candidate = Math.max(startSeconds, position) > loopA + 0.5 ? Math.max(startSeconds, position) : Math.min(upper, loopA + SKIP_SECONDS)
      if (candidate > loopA + 0.5) setLoopB(candidate)
      else { setLoopA(null); setLoopB(null) }
      return
    }
    setLoopA(null); setLoopB(null)
  }

  const state: AudioStatus = src === undefined && unavailable ? 'failed' : status
  useEffect(() => {
    onStatusChangeRef.current?.(state)
  }, [state])

  const shown = Math.max(0, position - startSeconds)
  const total = Math.max(0, duration - startSeconds)
  const controlSize = compact ? 'icon-sm' : 'icon'
  const loopLabel = loopA === null ? t('exam.audio.loopSetA') : loopB === null ? t('exam.audio.loopSetB') : t('exam.audio.loopClear')
  const loopBadge =
    loopA === null
      ? null
      : loopB === null
        ? t('exam.audio.loopStartMarked', { start: formatClock(Math.max(0, loopA - startSeconds) * 1000) })
        : t('exam.audio.loopActive', {
            start: formatClock(Math.max(0, loopA - startSeconds) * 1000),
            end: formatClock(Math.max(0, loopB - startSeconds) * 1000),
          })

  return (
    <div
      className={cn(
        'flex items-center border',
        compact ? 'rounded-full border-border/80 gap-2.5 px-2 py-1.5' : 'flex-wrap justify-between rounded-2xl border-border gap-x-3 gap-y-2.5 px-3 py-2.5 sm:flex-nowrap sm:justify-start',
        surface === 'stage' ? 'bg-card' : compact ? 'bg-secondary/60' : 'bg-surface-raised shadow-card-rest',
      )}
    >
      {src === undefined ? null : (
        <audio
          ref={audio}
          src={src}
          preload="auto"
          autoPlay={autoplay && allowedToPlay}
          onLoadedMetadata={(event) => applyLoadedMetadata(event.currentTarget)}
          onDurationChange={(event) => {
            const mediaDuration = event.currentTarget.duration
            if (Number.isFinite(mediaDuration) && mediaDuration > 0) {
              setDuration(mediaDuration)
              onDurationReadyRef.current?.(Math.max(0, mediaDuration - startSeconds))
            }
          }}
          onCanPlay={(event) => {
            if (!readyRef.current && event.currentTarget.readyState >= 1) applyLoadedMetadata(event.currentTarget)
          }}
          onSeeked={() => {
            seekTargetRef.current = null
          }}
          onTimeUpdate={(event) => {
            if (seekTargetRef.current !== null) {
              if (event.currentTarget.seeking) return
              seekTargetRef.current = null
            }
            const now = event.currentTarget.currentTime
            if (allowLoop && loopA !== null && loopB !== null && loopB - loopA >= 0.5 && now >= loopB && !loopSeekingRef.current) {
              loopSeekingRef.current = true
              event.currentTarget.currentTime = loopA
              setPosition(loopA)
              return
            }
            loopSeekingRef.current = false
            setPosition(now)
            if (readyRef.current) onPositionChangeRef.current?.(now, false)
          }}
          onPlay={(event) => {
            if (!readyRef.current && event.currentTarget.readyState >= 1) applyLoadedMetadata(event.currentTarget)
            setPlaying(true)
            consumePlay()
          }}
          onPause={(event) => {
            setPlaying(false)
            if (readyRef.current) onPositionChangeRef.current?.(event.currentTarget.currentTime, true)
          }}
          onEnded={() => {
            setPlaying(false)
            setRunActive(false)
          }}
          onError={() => setStatus('failed')}
        />
      )}
      <ExamAudioTransport
        canSkip={allowScrub || playLimit === null}
        controlSize={controlSize}
        playVariant={playVariant}
        playing={playing}
        ready={state === 'ready'}
        allowedToPlay={allowedToPlay}
        onRewind={() => skipBy(-SKIP_SECONDS)}
        onToggle={toggle}
        onForward={() => skipBy(SKIP_SECONDS)}
      />
      <div className={cn('flex min-w-0 flex-1 flex-col gap-1', !compact && 'order-last basis-full sm:order-none sm:basis-auto')}>
        {state === 'failed' ? (
          <p role="alert" className={cn('min-w-0 break-words type-meta text-destructive', compact && 'truncate')}>
            {t('exam.audio.failed')}
          </p>
        ) : state === 'loading' || src === undefined ? (
          <>
            <span aria-hidden="true" data-part="audio/wait" className="h-1.5 w-full animate-pulse rounded-full bg-chip motion-reduce:animate-none" />
            <p className={cn('type-meta text-muted-foreground', compact && 'truncate')}>{t('exam.audio.loading')}</p>
          </>
        ) : (
          <ExamAudioTrack
            allowScrub={allowScrub}
            shown={shown}
            total={total}
            compact={compact}
            hasCompactBadges={playLimit !== null || loopBadge !== null || offlineReady}
            playLimit={playLimit}
            playCount={playCount}
            allowedToPlay={allowedToPlay}
            loopBadge={loopBadge}
            offlineReady={offlineReady}
            onSeek={(value) => seekTo(startSeconds + value)}
          />
        )}
      </div>
      {state === 'ready' ? (
        <ExamAudioTrailing
          rate={rate}
          rates={rates}
          onRateChange={onRateChange}
          allowLoop={allowLoop}
          loopActive={loopA !== null}
          loopLabel={loopLabel}
          onToggleLoop={toggleLoop}
          controlSize={controlSize}
          canStartNewPlay={canStartNewPlay}
          onRestart={restart}
        />
      ) : null}
      {state === 'failed' ? (
        <Button variant="outline" size="sm" onClick={retry}>
          {t('common.retry')}
        </Button>
      ) : null}
    </div>
  )
}
