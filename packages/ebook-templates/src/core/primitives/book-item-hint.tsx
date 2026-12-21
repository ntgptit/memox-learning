import type { ReactNode } from 'react'

import { renderInlineEmphasis } from './book-inline-text.tsx'

export function itemHintId(prefix: string, item: { itemId: string; hint?: string }): string | undefined {
  return item.hint === undefined ? undefined : `${prefix}-${item.itemId}-hint`
}

export function BookItemHint({ id, text }: { id: string | undefined; text: string | undefined }): ReactNode {
  if (id === undefined || text === undefined) return null
  return (
    <p id={id} data-item-hint="" className="eb-muted-ink min-w-0 whitespace-pre-line text-pretty text-sm">
      {renderInlineEmphasis(text)}
    </p>
  )
}
