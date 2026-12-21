import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { useHost } from '../kit/context.tsx'
import { BookAudioCapsuleView } from '../strategies/audio-capsule.tsx'
import { stripInlineEmphasis } from './book-inline-text.tsx'
import type { EbookAudioCue } from '../schema/index.ts'

export function resolveAudioCueUrl(host: EbookRuntimeHost, cue: EbookAudioCue): string | null {
  if (cue.trackKey && host.resolveAudioTrackUrl) {
    return host.resolveAudioTrackUrl(cue.trackKey)
  }
  if (cue.assetId) {
    return host.resolveMediaUrl(cue.assetId)
  }
  return null
}

export function triggerAudioCue(host: EbookRuntimeHost, cue: EbookAudioCue): void {
  const resolvedUrl = resolveAudioCueUrl(host, cue)
  if (resolvedUrl === null && host.onAudioPending) {
    host.onAudioPending(cue)
    return
  }
  host.onPlayAudio(cue)
}

export interface BookAudioCapsuleProps {
  cue: EbookAudioCue
  compactIconOnly?: boolean
}

export function BookAudioCapsule({ cue, compactIconOnly = false }: BookAudioCapsuleProps): ReactNode {
  const host = useHost()
  const isThisCue = host.audioState.activeCueId === cue.cueId
  const status: 'idle' | 'loading' | 'playing' =
    isThisCue && host.audioState.status === 'loading'
      ? 'loading'
      : isThisCue && host.audioState.status === 'playing'
        ? 'playing'
        : 'idle'

  const stateLabel =
    status === 'loading'
      ? host.t('ebook.audio.loading')
      : status === 'playing'
        ? host.t('ebook.audio.playing')
        : host.t('ebook.audio.play')

  const ariaLabel = cue.label ? `${stripInlineEmphasis(cue.label)} — ${stateLabel}` : stateLabel
  const showTranscriptFallback =
    isThisCue &&
    (host.audioState.status === 'offline' || host.audioState.status === 'error') &&
    Boolean(cue.transcriptFallback)

  return (
    <BookAudioCapsuleView
      cue={cue}
      status={status}
      stateLabel={stateLabel}
      ariaLabel={ariaLabel}
      compactIconOnly={compactIconOnly}
      showTranscriptFallback={showTranscriptFallback}
      onTrigger={() => triggerAudioCue(host, cue)}
    />
  )
}
