import type { ReactNode } from 'react'

import { resolveTranslation } from '../../../../core/blocks/translation-text.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { BookRevealDisclosure } from '../../../../core/primitives/book-reveal-disclosure.tsx'
import { translationKey, type EbookBlock } from '../../../../core/schema/index.ts'

type Payload = Extract<EbookBlock, { kind: 'speaking-drill' }>['payload']
type AskedLook = 'comic' | 'asked'

const MODEL_NAME = /^(\u3008[^\u3009]+\u3009)\s*/u
/** "A ..., / B ...": what each of the two people has to say. */
const NEXT_SPEAKER = /\s*\/\s*(?=[B-D] )/u
const SPEAKER = /^([A-D]) /u

export const isAsked = (appearance: string | undefined): appearance is AskedLook => appearance === 'comic' || appearance === 'asked'

function Words({ text }: { text: string }): ReactNode {
  const who = SPEAKER.exec(text)?.[1]
  return (
    <p className="b4-asked-words">
      {who ? <span className="b4-who">{who}</span> : null}
      <span>{renderInlineEmphasis(who ? text.slice(2) : text)}</span>
    </p>
  )
}

/** "comic": the two people speak in balloons at both sides of their picture. "asked": the lines stand between the cues and the picture. */
export function AskedModel({ look, modelLabel = '', src, alt, lines }: { look: AskedLook; modelLabel?: string; src: string | null; alt: string; lines: Payload['modelLines'] }): ReactNode {
  const host = useHost()
  const name = MODEL_NAME.exec(modelLabel)?.[1]
  const picture = src ? <img src={src} alt={alt} loading="lazy" className="b4-asked-picture" /> : null
  const said = lines.map((line) => {
    const meaning = resolveTranslation(host, translationKey.line(line.lineId), line.text)
    return (
      <div key={line.lineId} className="b4-asked-line">
        {look === 'asked' && line.speaker ? <span className="b4-who">{line.speaker}</span> : null}
        <div>
          <p>{renderInlineEmphasis(line.text)}</p>
          {meaning ? <p lang={host.translationLang} className="b4-tr">{renderInlineEmphasis(meaning)}</p> : null}
        </div>
      </div>
    )
  })
  return (
    <div data-asked={look} className="b4-box b4-asked">
      {name ? <span className="b4-box-label">{name}</span> : null}
      <div className="b4-asked-cues">
        {modelLabel.replace(MODEL_NAME, '').split(NEXT_SPEAKER).map((text) => <Words key={text} text={text} />)}
      </div>
      {look === 'comic' ? <>{said[0]}{picture}{said.slice(1)}</> : <><div className="b4-asked-said">{said}</div>{picture}</>}
    </div>
  )
}

/** The words for every talk of the learner, those of A and of B side by side or one under the other. */
export function AskedPairs({ look, pairs }: { look: AskedLook; pairs: NonNullable<Payload['cuePairs']> }): ReactNode {
  const host = useHost()
  return (
    <ol data-asked={look} className="b4-asked-pairs">
      {pairs.map((pair, idx) => {
        const meaning = resolveTranslation(host, translationKey.item(pair.itemId), pair.chips.join(' '))
        return (
          <li key={pair.itemId}>
            <span className="b4-item-number">({idx + 1})</span>
            <div className="b4-asked-pair">
              {pair.chips.map((chip) => <Words key={chip} text={chip} />)}
            </div>
            <div className="b4-asked-answer">
              {meaning ? <p lang={host.translationLang} className="b4-tr">{renderInlineEmphasis(meaning)}</p> : null}
              {(pair.sampleLines && pair.sampleLines.length > 0) || pair.sampleAnswer ? (
                <BookRevealDisclosure itemId={pair.itemId} sampleLines={pair.sampleLines} sampleAnswer={pair.sampleAnswer} showLabel={host.t('ebook.drill.showSample')} hideLabel={host.t('ebook.drill.hideSample')} />
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
