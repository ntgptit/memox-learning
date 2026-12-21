import type { ReactNode } from 'react'

import { useHost, useKit } from '../kit/context.tsx'
import { resolveAudioCueUrl, stripInlineEmphasis, triggerAudioCue } from '../primitives/index.ts'
import type { EbookAudioCue } from '../schema/index.ts'
import { useStudyGuide } from '../study-guide/index.ts'

export { resolveAudioCueUrl, triggerAudioCue }

export function AudioTrigger({
  cue,
  compactIconOnly = false,
  suppressTranscriptFallback = false,
  ownerBlockId,
}: {
  cue: EbookAudioCue
  compactIconOnly?: boolean
  suppressTranscriptFallback?: boolean
  ownerBlockId?: string
}): ReactNode {
  const host = useHost()
  const { strategies } = useKit()
  const studyGuide = useStudyGuide()
  const lockedByStudyGuide =
    studyGuide.mode === 'after-check' &&
    (ownerBlockId !== undefined ? !studyGuide.isBlockGuideVisible(ownerBlockId) : !studyGuide.visible)
  const effectiveSuppress = suppressTranscriptFallback || lockedByStudyGuide
  const safeCue: EbookAudioCue =
    effectiveSuppress && cue.transcriptFallback !== undefined
      ? { ...cue, transcriptFallback: undefined }
      : cue
  const isThisCue = host.audioState.activeCueId === safeCue.cueId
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
  const ariaLabel = safeCue.label ? `${stripInlineEmphasis(safeCue.label)} — ${stateLabel}` : stateLabel
  const showTranscriptFallback =
    !effectiveSuppress &&
    isThisCue &&
    (host.audioState.status === 'offline' || host.audioState.status === 'error') &&
    Boolean(safeCue.transcriptFallback)

  return (
    <strategies.audioTrigger.Render
      cue={safeCue}
      status={status}
      stateLabel={stateLabel}
      ariaLabel={ariaLabel}
      compactIconOnly={compactIconOnly}
      showTranscriptFallback={showTranscriptFallback}
      onTrigger={() => triggerAudioCue(host, safeCue)}
    />
  )
}
