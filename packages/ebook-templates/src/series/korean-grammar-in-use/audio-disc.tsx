import type { ReactNode } from 'react'

import { useEbookRenderContext } from '../../core/kit/context.tsx'
import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { AudioTriggerRenderProps, AudioTriggerStrategy } from '../../core/strategies/contracts.ts'

function extractTrackParts(label?: string): { prefix: string; num: string } {
  const raw = (label ?? '').trim()
  const m = /^Track\s+(\d+)$/i.exec(raw)
  if (m) return { prefix: 'Track', num: m[1]! }
  const cd = /^CD(\d+)\s+TRACK\s+(\d+)$/i.exec(raw)
  if (cd) return { prefix: `CD${cd[1]}`, num: cd[2]! }
  return { prefix: 'Track', num: raw || '♪' }
}

export function KgiuDiscAudioTrigger({
  cue,
  status,
  stateLabel,
  ariaLabel,
  showTranscriptFallback,
  onTrigger,
}: AudioTriggerRenderProps): ReactNode {
  const { templateKey } = useEbookRenderContext()
  const { prefix, num } = extractTrackParts(cue.label)
  const isHeadphone = templateKey === 'korean-grammar-in-use/intermediate'
  return (
    <span className="inline-flex shrink-0 flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onTrigger}
        aria-label={ariaLabel}
        aria-pressed={status === 'playing'}
        data-audio-status={status}
        data-audio-style={isHeadphone ? 'headphone' : 'disc'}
        className="kgiu-disc-btn relative inline-flex size-11 shrink-0 flex-col items-center justify-center rounded-full border-2 text-center leading-none shadow-2xs transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {isHeadphone ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 44 44"
            className="pointer-events-none absolute -top-1.5 inset-x-0 mx-auto size-11"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          >
            <path d="M8 22a14 14 0 0 1 28 0" />
            <rect x="4" y="20" width="4" height="9" rx="2" fill="currentColor" stroke="none" />
            <rect x="36" y="20" width="4" height="9" rx="2" fill="currentColor" stroke="none" />
          </svg>
        ) : null}
        <span className="kgiu-disc-prefix font-semibold tracking-tight opacity-90">{prefix}</span>
        {' '}
        <span className="kgiu-disc-num mt-0.5 text-xs font-extrabold tabular-nums">
          {status === 'loading' ? '…' : status === 'playing' ? '■' : num}
        </span>
      </button>
      {status !== 'idle' ? <span className="eb-audio-status text-xs font-medium">{stateLabel}</span> : null}
      {showTranscriptFallback ? (
        <span className="text-sm text-muted-foreground">{renderInlineEmphasis(cue.transcriptFallback)}</span>
      ) : null}
    </span>
  )
}

export const kgiuDiscAudioStrategy: AudioTriggerStrategy = {
  id: 'kgiu-disc',
  Render: KgiuDiscAudioTrigger,
}
