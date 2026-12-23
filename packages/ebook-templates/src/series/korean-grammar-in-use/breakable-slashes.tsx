import { Fragment, type ReactNode } from 'react'

import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'

/** Lets a narrow line break after "/" ("sister/brother"), never inside a word. */
export function renderBreakableSlashes(text: string): ReactNode {
  if (!text.includes('/') || stripInlineEmphasis(text) !== text) return renderInlineEmphasis(text)
  return text.split(/(?<=\/)/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? <wbr /> : null}
      {renderInlineEmphasis(part)}
    </Fragment>
  ))
}
