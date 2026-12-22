import type { ReactNode } from 'react'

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
  const { prefix, num } = extractTrackParts(cue.label)
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onTrigger}
        aria-label={ariaLabel}
        aria-pressed={status === 'playing'}
        data-audio-status={status}
        className="kgiu-disc-btn relative inline-flex size-11 shrink-0 flex-col items-center justify-center rounded-full border-2 text-center leading-none shadow-2xs transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="text-[9px] font-semibold tracking-tight opacity-85">{prefix}</span>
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
