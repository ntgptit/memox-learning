import type { ReactNode } from 'react'

import type { VocabGridCapabilityProps, VocabGridEntryView } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'

function Word({ entry, translationLang }: { entry: VocabGridEntryView; translationLang?: string }): ReactNode {
  return (
    <>
      <button type="button" data-saved={entry.saved ? '' : undefined} onClick={entry.onSelect} className="b4-word">
        {entry.media}
        <span className="b4-word-term">
          {renderInlineEmphasis(entry.term)}
          {entry.pronunciation ? <span className="b4-word-sound"> [{entry.pronunciation}]</span> : null}
        </span>
        {entry.meaning ? (
          <span lang={translationLang} className="b4-word-meaning">
            {renderInlineEmphasis(entry.meaning)}
          </span>
        ) : null}
      </button>
      {entry.audioCue}
    </>
  )
}

function VocabHead({ title, meaning, titleLang, translationLang }: { title?: string; meaning?: string; titleLang?: string; translationLang?: string }): ReactNode {
  if (!title) return null
  return (
    <div data-section-level="3" className="b4-subhead">
      <span aria-hidden="true" className="b4-subhead-mark" />
      <h3 lang={titleLang}>{renderInlineEmphasis(title)}</h3>
      {meaning ? (
        <span lang={translationLang} className="b4-subhead-under">
          {renderInlineEmphasis(meaning)}
        </span>
      ) : null}
    </div>
  )
}

/** Column each word starts in; the book closes the last cell of every row at the right, so only the words count. */
function placeWords(entries: readonly VocabGridEntryView[], columns: number): ReadonlyArray<{ entry: VocabGridEntryView; column: number; row: number }> {
  let column = 0
  let row = 0
  return entries.map((entry) => {
    const span = entry.colSpan ?? 1
    if (column > 0 && (entry.startsRow || column + span > columns)) {
      column = 0
      row += 1
    }
    const placed = { entry, column, row }
    column += span
    return placed
  })
}

export function VocabGrid({ kind, columns = 4, title, titleLang, titleTranslation, titleMeaning, translationLang, entries }: VocabGridCapabilityProps): ReactNode {
  if (kind !== 'vocab-grid') {
    return (
      <div data-long={entries.length > 44 ? '' : undefined} className="b4-glossary">
        {title ? <h3 lang={titleLang} className="b4-glossary-tab">{renderInlineEmphasis(title)}</h3> : null}
        {titleTranslation ? <p lang={translationLang} className="b4-tr b4-glossary-under">{renderInlineEmphasis(titleTranslation)}</p> : null}
        <ul data-columns={entries.filter((entry) => entry.startsRow).length + 1} className="b4-glossary-list">
          {entries.map((entry) => (
            <li key={entry.vocabId} data-fresh={entry.startsRow ? '' : undefined}>
              <Word entry={entry} translationLang={translationLang} />
            </li>
          ))}
        </ul>
      </div>
    )
  }
  if (entries.some((entry) => entry.media)) {
    return (
      <div className="b4-vocab">
        <VocabHead title={title} titleLang={titleLang} meaning={titleMeaning} translationLang={translationLang} />
        <ul className="b4-vocab-pictures">
          {entries.map((entry) => (
            <li key={entry.vocabId}>
              <Word entry={entry} translationLang={translationLang} />
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <div className="b4-vocab">
      <VocabHead title={title} titleLang={titleLang} meaning={titleMeaning} translationLang={translationLang} />
      <ul className="b4-vocab-table" style={{ '--b4-cols': columns } as React.CSSProperties}>
        {placeWords(entries, columns).map(({ entry, column }) => (
          <li key={entry.vocabId} data-first={column === 0 ? '' : undefined} data-last={column + (entry.colSpan ?? 1) === columns ? '' : undefined} data-fresh={entry.startsRow ? '' : undefined} style={{ '--b4-col': column + 1, '--b4-span': entry.colSpan ?? 1 } as React.CSSProperties}>
            <Word entry={entry} translationLang={translationLang} />
          </li>
        ))}
      </ul>
    </div>
  )
}
