import { PauseIcon, PlayIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useAudioBackground } from '@/shared/hooks/use-audio-background'
import { useT } from '@/shared/hooks/use-t'

export interface MediaInlineAudioProps {
  assetId: string
  name: string
  activeId: string | null
  onActivate: (id: string | null) => void
  resolveUrl: (id: string, options?: { force?: boolean }) => Promise<string>
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const total = Math.round(seconds)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

export function MediaInlineAudio({ assetId, name, activeId, onActivate, resolveUrl }: MediaInlineAudioProps) {
  const t = useT()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const activeIdRef = useRef<string | null>(activeId)
  const generationRef = useRef(0)
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [duration, setDuration] = useState<number | null>(null)
  const playing = activeId === assetId && !loading && !failed

  const { mayStart } = useAudioBackground({
    hold: () => {
      if (activeIdRef.current !== assetId) return
      generationRef.current += 1
      setLoading(false)
      onActivate(null)
    },
  })

  useEffect(() => {
    activeIdRef.current = activeId
  }, [activeId])

  useEffect(() => {
    const el = audioRef.current
    return () => {
      el?.pause()
    }
  }, [url])

  useEffect(() => {
    return () => {
      generationRef.current += 1
      if (activeIdRef.current === assetId) onActivate(null)
    }
  }, [assetId, onActivate])

  useEffect(() => {
    const el = audioRef.current
    if (el === null) return
    if (activeId !== assetId && !el.paused) {
      el.pause()
    }
  }, [activeId, assetId])

  useEffect(() => {
    if (activeId !== assetId || url === null) return
    const el = audioRef.current
    if (el === null) return
    if (!mayStart()) {
      onActivate(null)
      return
    }
    const gen = generationRef.current
    void el.play().catch((error: unknown) => {
      if (isAbortError(error)) return
      if (generationRef.current !== gen || activeIdRef.current !== assetId) return
      setUrl(null)
      setFailed(true)
      onActivate(null)
    })
  }, [activeId, assetId, mayStart, onActivate, url])

  const toggle = () => {
    if (activeId === assetId) {
      generationRef.current += 1
      audioRef.current?.pause()
      onActivate(null)
      return
    }
    const retryingAfterFailure = failed
    setFailed(false)
    generationRef.current += 1
    const gen = generationRef.current
    if (url !== null && !retryingAfterFailure) {
      onActivate(assetId)
      return
    }
    setUrl(null)
    setLoading(true)
    onActivate(assetId)
    void resolveUrl(assetId, retryingAfterFailure ? { force: true } : undefined).then(
      (nextUrl) => {
        if (generationRef.current !== gen) return
        setUrl(nextUrl)
        setLoading(false)
      },
      () => {
        if (generationRef.current !== gen) return
        setUrl(null)
        setLoading(false)
        setFailed(true)
        if (activeIdRef.current === assetId) onActivate(null)
      },
    )
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <Button
        type="button"
        size="icon-sm"
        variant={playing ? 'secondary' : 'outline'}
        aria-label={t(playing ? 'admin.media.audioPause' : 'admin.media.audioPlay', { name })}
        onClick={toggle}
      >
        {loading ? <Spinner /> : playing ? <PauseIcon aria-hidden="true" /> : <PlayIcon aria-hidden="true" />}
      </Button>
      {duration !== null ? <span className="type-meta tabular-nums text-muted-foreground">{formatDuration(duration)}</span> : null}
      {failed ? <span className="type-meta text-destructive">{t('admin.media.audioError')}</span> : null}
      {url === null ? null : (
        <audio
          ref={audioRef}
          src={url}
          preload="metadata"
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
          onEnded={() => {
            if (activeIdRef.current === assetId) onActivate(null)
          }}
          onError={() => {
            setUrl(null)
            setFailed(true)
            if (activeIdRef.current === assetId) onActivate(null)
          }}
        />
      )}
    </span>
  )
}
