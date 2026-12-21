import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../primitives/book-inline-text.tsx'
import type { AudioTriggerRenderProps, AudioTriggerStrategy } from './contracts.ts'

function AudioGlyph({ status, compact }: { status: 'idle' | 'loading' | 'playing'; compact?: boolean }): ReactNode {
  if (status === 'loading') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 animate-spin" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.28" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    )
  }
  if (status === 'playing') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5" fill="currentColor">
        <rect x="6" y="6" width="12" height="12" rx="2" />
      </svg>
    )
  }
  if (compact) {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none" />
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
      </svg>
    )
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 translate-x-[0.5px]" fill="currentColor">
      <polygon points="7,5 19,12 7,19" />
    </svg>
  )
}

export function BookAudioCapsuleView({
  cue,
  status,
  stateLabel,
  ariaLabel,
  compactIconOnly,
  showTranscriptFallback,
  onTrigger,
}: AudioTriggerRenderProps): ReactNode {
  if (compactIconOnly) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={onTrigger}
          aria-label={ariaLabel}
          aria-pressed={status === 'playing'}
          data-audio-status={status}
          className="eb-audio-icon-btn inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="eb-audio-icon-inner flex min-h-7 min-w-7 px-1 items-center justify-center rounded-full border shadow-2xs transition-colors">
            <AudioGlyph status={status} compact />
          </span>
        </button>
        {showTranscriptFallback ? (
          <span className="text-sm text-muted-foreground">{renderInlineEmphasis(cue.transcriptFallback)}</span>
        ) : null}
      </span>
    )
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onTrigger}
        aria-label={ariaLabel}
        aria-pressed={status === 'playing'}
        data-audio-status={status}
        className="eb-audio-capsule relative inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2 py-1 pr-2.5 text-sm font-medium shadow-2xs transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="eb-audio-badge flex size-5 shrink-0 items-center justify-center rounded-full">
          <AudioGlyph status={status} />
        </span>
        <span>{cue.label ? renderInlineEmphasis(cue.label) : stateLabel}</span>
        {cue.label && status !== 'idle' ? (
          <span className="eb-audio-status text-xs font-medium">{stateLabel}</span>
        ) : null}
      </button>
      {showTranscriptFallback ? (
        <span className="text-sm text-muted-foreground">{renderInlineEmphasis(cue.transcriptFallback)}</span>
      ) : null}
    </span>
  )
}

export const capsuleAudioStrategy: AudioTriggerStrategy = {
  id: 'capsule',
  Render: BookAudioCapsuleView,
}
