import type { ReactNode } from 'react'

import { resolveTranslation } from '../../../../core/blocks/translation-text.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { BookRevealDisclosure } from '../../../../core/primitives/book-reveal-disclosure.tsx'
import { translationKey, type EbookBlock } from '../../../../core/schema/index.ts'

type Payload = Extract<EbookBlock, { kind: 'speaking-drill' }>['payload']

const MODEL_NAME = /^(\u3008[^\u3009]+\u3009)\s*/u

/** The drawing of the model stands beside its talk; the words it was made from follow in small grey letters. */
export function SketchModel({ modelLabel = '', src, alt, lines }: { modelLabel?: string; src: string | null; alt: string; lines: ReactNode }): ReactNode {
  const name = MODEL_NAME.exec(modelLabel)?.[1]
  return (
    <div className="b4-box b4-sketch">
      {name ? <span className="b4-box-label">{name}</span> : null}
      {src ? <img src={src} alt={alt} loading="lazy" className="b4-sketch-picture" /> : null}
      <div className="b4-sketch-said">
        {lines}
        <p className="b4-sketch-words">{renderInlineEmphasis(modelLabel.replace(MODEL_NAME, ''))}</p>
      </div>
    </div>
  )
}

/** Two drawings in a row, each with the words to use beside it. */
export function SketchPairs({ pairs }: { pairs: NonNullable<Payload['cuePairs']> }): ReactNode {
  const host = useHost()
  return (
    <ol className="b4-sketches">
      {pairs.map((pair, idx) => {
        const src = pair.assetId ? host.resolveMediaUrl(pair.assetId) : null
        const meaning = resolveTranslation(host, translationKey.item(pair.itemId), pair.chips.join(' '))
        return (
          <li key={pair.itemId}>
            <span className="b4-item-number">({idx + 1})</span>
            {src ? <img src={src} alt={stripInlineEmphasis(pair.chips[0]) ?? ''} loading="lazy" className="b4-sketch-drawing" /> : null}
            <div className="b4-sketch-cue">
              {pair.chips.map((chip) => <p key={chip} className="b4-sketch-words">{renderInlineEmphasis(chip)}</p>)}
              {meaning ? <p lang={host.translationLang} className="b4-tr">{renderInlineEmphasis(meaning)}</p> : null}
              {pair.sampleLines && pair.sampleLines.length > 0 ? (
                <BookRevealDisclosure itemId={pair.itemId} sampleLines={pair.sampleLines} showLabel={host.t('ebook.drill.showSample')} hideLabel={host.t('ebook.drill.hideSample')} />
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
