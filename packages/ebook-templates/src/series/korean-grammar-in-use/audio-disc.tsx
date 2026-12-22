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
        className={`kgiu-disc-btn relative inline-flex size-11 shrink-0 flex-col items-center justify-center rounded-full border-2 text-center leading-none shadow-2xs transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
          isHeadphone ? 'mt-2' : ''
        }`}
      >
        {isHeadphone ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 60 52"
            className="kgiu-disc-headphone-svg pointer-events-none absolute -top-2.5 -left-2 h-[52px] w-[60px]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <path d="M7 29C7 12 17 4 30 4C43 4 53 12 53 29" />
            <rect x="3" y="24" width="5" height="12" rx="2.5" fill="currentColor" stroke="none" />
            <rect x="52" y="24" width="5" height="12" rx="2.5" fill="currentColor" stroke="none" />
          </svg>
        ) : null}
        <span className="kgiu-disc-prefix relative z-10 font-semibold tracking-tight">{prefix}</span>
        {' '}
        <span className="kgiu-disc-num relative z-10 mt-0.5 text-xs font-extrabold tabular-nums">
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
