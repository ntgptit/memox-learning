import type { ReactNode } from 'react'

import { explanationLangAttrs, type BilingualParts } from '../../core/explanation/lang-attrs.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'

const LONG_CELL_CHARS = 7
const LONG_CELL_EM = 4.2
const HANGUL_RE = /[가-힣]/

/** Width of a printed text in em: a Hangul syllable is one em, digits, Latin letters and signs a little over half. */
export function textEm(text: string): number {
  return [...text].reduce((sum, char) => sum + (HANGUL_RE.test(char) ? 1 : 0.6), 0)
}

function isLongNumberCell(text: string): boolean {
  return stripInlineEmphasis(text)
    .split('\n')
    .some((line) => line.length > LONG_CELL_CHARS || textEm(line) > LONG_CELL_EM)
}

/** Number tables keep every cell on its printed lines; cells that would not fit the column get the smaller size. */
export function sizeNumberCells(
  rows: readonly (readonly ReactNode[])[],
  cellText: readonly (readonly string[])[] | undefined,
): readonly (readonly ReactNode[])[] {
  if (cellText === undefined) return rows
  return rows.map((row, rowIdx) =>
    row.map((cell, cellIdx) =>
      isLongNumberCell(cellText[rowIdx]?.[cellIdx] ?? '') ? (
        <span key={cellIdx} data-number-cell="long">
          {cell}
        </span>
      ) : (
        cell
      ),
    ),
  )
}

const CELL_SIGNS: Readonly<Record<string, string>> = { '○': 'ring', '×': 'cross', '→': 'arrow' }
export const PHRASE_ROW_EM = 15

/** "에릭 씨가 집에 가요. (○)" is an example sentence, not a phrase of the table. */
const GRADED_EXAMPLE_RE = /[(（][○×][)）]$/

/** A cell that opens with a sign alone carries its name; short one-phrase cells of a row are centred together, as printed. */
export function markSignAndPhraseCells(
  rows: readonly (readonly ReactNode[])[],
  cellText: readonly (readonly string[])[] | undefined,
  spans: readonly (readonly { colSpan?: number }[])[] | undefined,
  hasRowHead: boolean,
  centrePhrases: boolean,
): readonly (readonly ReactNode[])[] {
  if (cellText === undefined) return rows
  return rows.map((row, rowIdx) => {
    const texts = row.map((_, cellIdx) => stripInlineEmphasis(cellText[rowIdx]?.[cellIdx] ?? '').trim())
    const isPhrase = (cellIdx: number) => texts[cellIdx] !== '' && !(hasRowHead && cellIdx === 0) && !/^[•(]/.test(texts[cellIdx]!) && !GRADED_EXAMPLE_RE.test(texts[cellIdx]!)
    const fits = texts.every((text, cellIdx) => !isPhrase(cellIdx) || textEm(text) <= PHRASE_ROW_EM)
    return row.map((cell, cellIdx) => {
      const sign = CELL_SIGNS[texts[cellIdx]!.split('\n')[0]!]
      const centred = centrePhrases && isPhrase(cellIdx) && (fits || (spans?.[rowIdx]?.[cellIdx]?.colSpan ?? 1) > 1)
      return sign === undefined && !centred ? cell : (
        <div key={cellIdx} data-cell-sign={sign} data-cell-phrase={centred ? '' : undefined}>
          {cell}
        </div>
      )
    })
  })
}

/** A sentence diagram marks whole words, or only a part of each word such as its particle. */
export function sentenceMarks(cellText: readonly (readonly string[])[] | undefined): 'part' | undefined {
  const marksPart = (text: string) => text.includes('**') && /[\p{L}\p{N}]/u.test(text.replace(/\*\*.+?\*\*/g, ''))
  return cellText?.[0]?.some(marksPart) ? 'part' : undefined
}

/** "Base Form | –아/어요 | Base Form | –아/어요" repeats every 2 columns; undefined when the heads do not repeat. */
export function repeatedHeadSpan(headers: readonly string[]): number | undefined {
  for (let span = 2; span * 2 <= headers.length; span += 1) {
    if (headers.length % span === 0 && headers.every((head, idx) => head === headers[idx % span])) return span
  }
  return undefined
}

const WORD_BANK_ROW_EM = 30

/** The books set a word bank on one row while it fits; longer banks become columns: two for four words, otherwise three. */
export function wordBankColumns(words: readonly string[]): number | undefined {
  const total = words.reduce((sum, word) => sum + textEm(stripInlineEmphasis(word)), 0)
  if (total <= WORD_BANK_ROW_EM) return undefined
  return words.length === 4 ? 2 : 3
}

const FOOTNOTE_SIGN_RE = /^\s*([*★※])\s*/

export function KgiuTableFootnote({
  source,
  explanationLang,
  translated,
  translationLang,
}: BilingualParts & {
  translationLang?: string
}): ReactNode {
  const sign = source ? FOOTNOTE_SIGN_RE.exec(source)?.[1] : undefined
  const ownLine = sign !== undefined && translated?.trimStart().startsWith(sign) ? translated.replace(FOOTNOTE_SIGN_RE, '') : translated
  return (
    <span data-table-footnote="" data-footnote-sign={sign} className="flex flex-col">
      {source ? <span {...explanationLangAttrs(explanationLang)} className="whitespace-pre-line">{renderInlineEmphasis(source)}</span> : null}
      {ownLine ? (
        <span lang={translationLang} data-footnote-translation="">
          {renderInlineEmphasis(ownLine)}
        </span>
      ) : null}
    </span>
  )
}
