import { createContext, useContext, type ReactNode } from 'react'

import type { EbookCoreKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'

const InsideTip = createContext(false)

export function useInsideTip(): boolean {
  return useContext(InsideTip)
}

/** The blue frame of a TIPS box; it holds the note and the examples the book prints under it. */
export function TipFrame({ children }: { children: ReactNode }): ReactNode {
  return (
    <InsideTip value={true}>
      <aside data-tone="tip" className="b4-tips">
        {children}
      </aside>
    </InsideTip>
  )
}

export const NoteCallout: EbookCoreKit['NoteCallout'] = ({ tone, title, titleLang, titleTranslation, translationLang, label, children }) => {
  if (tone === 'tip') {
    return (
      <>
        {label ? (
          <div className="b4-tips-head">
            <span className="b4-tips-badge">TIPS</span>
            <span className="b4-tips-tab">{renderInlineEmphasis(label)}</span>
          </div>
        ) : null}
        {title ? <h4 lang={titleLang} className="b4-tips-title">{renderInlineEmphasis(title)}</h4> : null}
        <div className="b4-tips-body">{children}</div>
      </>
    )
  }
  return (
    <aside data-tone={tone} className="b4-note">
      {title ? <h4 lang={titleLang} className="b4-note-title">{renderInlineEmphasis(title)}</h4> : null}
      {titleTranslation ? <p lang={translationLang} className="b4-tr">{renderInlineEmphasis(titleTranslation)}</p> : null}
      <div className="b4-note-body">{children}</div>
    </aside>
  )
}
