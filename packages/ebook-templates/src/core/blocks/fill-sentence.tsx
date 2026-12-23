import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { renderInlineEmphasis } from '../primitives/index.ts'

export function FillSentenceTranslation({ text, host }: { text: string | undefined; host: EbookRuntimeHost }): ReactNode {
  if (text === undefined) return null
  return (
    <p data-sentence-translation="" lang={host.translationLang} className="eb-f-tr eb-muted-ink whitespace-pre-line text-pretty text-sm">
      {renderInlineEmphasis(text)}
    </p>
  )
}

/** Puts the translation of a sentence under its row; without one the row stays as it is. */
export function withSentenceTranslation(row: ReactNode, text: string | undefined, host: EbookRuntimeHost): ReactNode {
  if (text === undefined) return row
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      {row}
      <FillSentenceTranslation text={text} host={host} />
    </div>
  )
}
