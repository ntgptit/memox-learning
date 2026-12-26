import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'

/** One printed line: a small grey name, when somebody speaks, then the words. */
export function DialogueLine({
  speaker,
  text,
  explanationLang,
  translation,
  translationLang,
  audioCue,
  groupStart,
}: {
  speaker?: string
  text: string
  explanationLang?: string
  translation?: string
  translationLang?: string
  audioCue?: ReactNode
  groupStart?: boolean
}): ReactNode {
  return (
    <div data-group-start={groupStart ? '' : undefined} data-said={speaker ? (/^[A-Z]$/.test(speaker) ? 'letter' : 'name') : undefined} className="b4-line">
      {speaker ? <span className="b4-who">{renderInlineEmphasis(speaker)}</span> : null}
      <p lang={explanationLang} className="b4-said">
        {renderInlineEmphasis(text)}
        {audioCue}
        {translation ? (
          <span lang={translationLang} className="b4-tr">
            {renderInlineEmphasis(translation)}
          </span>
        ) : null}
      </p>
    </div>
  )
}
