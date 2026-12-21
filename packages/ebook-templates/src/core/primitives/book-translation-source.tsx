import type { ReactNode } from 'react'

import { renderInlineEmphasis } from './book-inline-text.tsx'

export interface BookTranslationSourceProps {
  languageCode: string
  text: string | undefined
  missingLabel: string
  id?: string
}

export function BookTranslationSource({ languageCode, text, missingLabel, id }: BookTranslationSourceProps): ReactNode {
  const source = text?.trim() ?? ''
  if (source === '') {
    return (
      <p id={id} data-translation-source="missing" role="note" className="eb-muted-ink rounded-md border border-dashed px-3 py-2 text-sm">
        {missingLabel}
      </p>
    )
  }
  return (
    <blockquote
      id={id}
      data-translation-source="ready"
      lang={languageCode}
      className="eb-translation-source whitespace-pre-line rounded-md border-l-4 border-[var(--eb-paper-edge)] px-3 py-2 text-pretty text-base leading-relaxed"
    >
      {renderInlineEmphasis(source)}
    </blockquote>
  )
}
