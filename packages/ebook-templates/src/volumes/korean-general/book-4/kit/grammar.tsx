import type { ReactNode } from 'react'

import type { GrammarBoxCapabilityProps } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { DialogueLine } from './lines.tsx'

/** "**name in the language of the reader**" on a line of its own: the book prints it beside the title. */
const NAMED = /^\*\*([^*\n]+)\*\*\n/u

export function GrammarBox({
  blockId,
  appearance,
  title,
  titleLang,
  titleTranslation,
  explanation,
  explanationLang,
  explanationTranslation,
  translationLang,
  table,
  examples,
}: GrammarBoxCapabilityProps): ReactNode {
  const text = explanationTranslation ?? explanation
  const name = NAMED.exec(text ?? '')?.[1]
  const bare = (words: string | undefined): string | undefined => words?.replace(NAMED, '')
  const tableLast = appearance === 'table-last'
  return (
    <section data-grammar-box={blockId} className="b4-grammar">
      <div className="b4-grammar-head">
        <span aria-hidden="true" className="b4-grammar-dot" />
        <h3 lang={titleLang}>{renderInlineEmphasis(title)}</h3>
        {name ? <span lang={explanationTranslation ? translationLang : explanationLang} className="b4-grammar-under">{name}</span> : null}
        {titleTranslation && titleTranslation.toLowerCase() !== name?.toLowerCase() ? <span lang={translationLang} className="b4-grammar-under">{renderInlineEmphasis(titleTranslation)}</span> : null}
      </div>
      {explanation ? <p lang={explanationLang} className="b4-grammar-text">{renderInlineEmphasis(bare(explanation))}</p> : null}
      {explanationTranslation ? <p lang={translationLang} className="b4-grammar-text">{renderInlineEmphasis(bare(explanationTranslation))}</p> : null}
      {tableLast ? null : table}
      {examples.length > 0 ? (
        <div className="b4-grammar-examples">
          {examples.map((line) => (
            <DialogueLine key={line.lineId} {...line} translationLang={translationLang} />
          ))}
        </div>
      ) : null}
      {tableLast ? table : null}
    </section>
  )
}
