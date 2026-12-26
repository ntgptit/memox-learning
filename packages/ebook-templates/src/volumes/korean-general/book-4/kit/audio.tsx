import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import type { AudioTriggerStrategy } from '../../../../core/strategies/contracts.ts'
import { capsuleAudioStrategy } from '../../../../core/strategies/audio-capsule.tsx'

const DISC_LABEL = /^(CD\s?\d+)\s+(TRACK\s?\d+)$/i

/** The disc and the track number of the book, as a button. */
export const discAudio: AudioTriggerStrategy = {
  id: 'korean-general-book-4-disc',
  Render: (props) => {
    const parts = props.cue.label ? DISC_LABEL.exec(props.cue.label.trim()) : null
    if (props.compactIconOnly || parts === null) return capsuleAudioStrategy.Render(props)
    return (
      <span className="b4-audio">
        <button type="button" onClick={props.onTrigger} aria-label={props.ariaLabel} aria-pressed={props.status === 'playing'} data-audio-status={props.status} className="b4-audio-button">
          <span aria-hidden="true" className="b4-disc">
            <span className="b4-disc-name">{parts[1]}</span>
          </span>
          <span className="b4-track">{parts[2]}</span>
          {props.status !== 'idle' ? <span className="b4-audio-state">{props.stateLabel}</span> : null}
        </button>
        {props.showTranscriptFallback ? <span className="b4-tr">{renderInlineEmphasis(props.cue.transcriptFallback)}</span> : null}
      </span>
    )
  },
}
