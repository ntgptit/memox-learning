import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import type { AudioTriggerRenderProps, AudioTriggerStrategy } from '../../../../core/strategies/contracts.ts'

const TRACK_NUMBER_RE = /(\d+)\s*$/

function extractTrackBadge(label?: string, trackKey?: string): string | null {
  const fromLabel = label ? TRACK_NUMBER_RE.exec(label.trim())?.[1] : undefined
  if (fromLabel) return fromLabel
  const fromKey = trackKey ? TRACK_NUMBER_RE.exec(trackKey.trim())?.[1] : undefined
  if (fromKey) return fromKey
  return null
}

function HeadphoneTrigger({
  cue,
  status,
  stateLabel,
  ariaLabel,
  compactIconOnly,
  showTranscriptFallback,
  onTrigger,
}: AudioTriggerRenderProps): ReactNode {
  const trackBadge = extractTrackBadge(cue.label, cue.trackKey)
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onTrigger}
        aria-label={ariaLabel}
        aria-pressed={status === 'playing'}
        data-tr-audio="headphone"
        data-audio-status={status}
        className="tr-headphone-btn relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="relative inline-flex h-7 min-w-8 items-end justify-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 36 28"
            className="pointer-events-none absolute inset-0 size-full"
            fill="none"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 17v-3a13 13 0 0 1 26 0v3" stroke="var(--tr-headphone-arch, currentColor)" />
            <rect x="2.5" y="15" width="4.5" height="9" rx="2" fill="var(--tr-track, currentColor)" stroke="var(--tr-track, currentColor)" />
            <rect x="29" y="15" width="4.5" height="9" rx="2" fill="var(--tr-track, currentColor)" stroke="var(--tr-track, currentColor)" />
          </svg>
          {status === 'loading' ? (
            <svg aria-hidden="true" viewBox="0 0 24 24" className="mb-0.5 size-3.5 animate-spin" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.28" strokeWidth="3" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ) : status === 'playing' ? (
            <svg aria-hidden="true" viewBox="0 0 24 24" className="mb-1 size-3" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          ) : !compactIconOnly && trackBadge !== null ? (
            <span className="relative mb-0.5 px-2 text-xs font-extrabold leading-none tabular-nums">
              {trackBadge}
            </span>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 24 24" className="mb-1 size-3 translate-x-[0.5px]" fill="currentColor">
              <polygon points="7,5 19,12 7,19" />
            </svg>
          )}
        </span>
        {!compactIconOnly && status !== 'idle' ? (
          <span className="text-xs font-semibold">{stateLabel}</span>
        ) : null}
      </button>
      {showTranscriptFallback ? (
        <span className="eb-muted-ink text-sm">{renderInlineEmphasis(cue.transcriptFallback)}</span>
      ) : null}
    </span>
  )
}

export const headphoneAudioStrategy: AudioTriggerStrategy = {
  id: 'headphone',
  Render: HeadphoneTrigger,
}
