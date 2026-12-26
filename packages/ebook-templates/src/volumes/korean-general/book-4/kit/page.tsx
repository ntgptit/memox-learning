import type { ReactNode } from 'react'

import type { EbookCoreKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'

/** "Bai 01": the word is light and the number is heavy, as in the footer of the book. */
function RunningText({ text }: { text: string }): ReactNode {
  const parts = /^(.*?)(\d+)$/.exec(text.trim())
  if (parts === null) return <span className="b4-running">{text}</span>
  return (
    <span className="b4-running">
      {parts[1]}
      <b>{parts[2]}</b>
    </span>
  )
}

export const PageFrame: EbookCoreKit['PageFrame'] = ({ pageLabel, side, pageKind, runningText, children }) => {
  const isOpener = pageKind === 'chapter-opener'
  return (
    <section data-object="" data-b4-page={isOpener ? 'opener' : pageKind === 'culture' ? 'culture' : 'page'} className="b4-sheet mx-auto w-full break-keep">
      <div className="b4-sheet-body">{children}</div>
      {pageLabel.length > 0 && !isOpener ? (
        <footer data-side={side ?? 'left'} className="b4-footer">
          {runningText ? <RunningText text={runningText} /> : null}
          <span className="b4-folio">{pageLabel}</span>
        </footer>
      ) : null}
    </section>
  )
}

export const ChapterHeader: EbookCoreKit['ChapterHeader'] = ({ title, subtitle, translation, badge }) => {
  const under = subtitle ?? translation
  return (
    <header className="b4-chapter">
      {badge ? <span className="b4-chapter-number">{renderInlineEmphasis(badge)}</span> : null}
      <span className="b4-chapter-text">
        <h1 className="b4-chapter-title">{renderInlineEmphasis(title)}</h1>
        {under ? <span className="b4-chapter-under">{renderInlineEmphasis(under)}</span> : null}
      </span>
    </header>
  )
}

/** The white line that cuts the band behind its title: it leaves the top edge, falls, and runs out along the bottom edge. */
function BandCurve(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 90 95" className="b4-band-curve" fill="none">
      <path d="M0 -2 C22 0 33 14 42 34 L55 63 C63 82 74 95 90 97" stroke="currentColor" strokeWidth="8" />
    </svg>
  )
}

export const SectionHeading: EbookCoreKit['SectionHeading'] = ({ title, titleLang, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
  const under = subtitle ?? translation
  if (level === 3 && badge && appearance === 'exercise-number') {
    return (
      <div data-numbered-prompt="" data-section-level="3" className="b4-numbered">
        <span data-exercise-number={badge} className="eb-exercise-number">{badge}</span>
        <div className="b4-numbered-text">
          <h3 lang={titleLang} className="b4-instruction">{renderInlineEmphasis(title)}</h3>
          {under ? <p className="b4-tr">{renderInlineEmphasis(under)}</p> : null}
        </div>
        {audioCue}
      </div>
    )
  }
  if (level === 3) {
    return (
      <div data-section-level="3" className="b4-subhead">
        <span aria-hidden="true" className="b4-subhead-mark" />
        <h3 lang={titleLang}>{renderInlineEmphasis(title)}</h3>
        {under ? <span className="b4-subhead-under">{renderInlineEmphasis(under)}</span> : null}
        {audioCue}
      </div>
    )
  }
  if (badge) {
    return (
      <div className="b4-step">
        <div className="b4-step-bar">
          <span className="b4-step-badge">{renderInlineEmphasis(badge)}</span>
          <h3 lang={titleLang}>{renderInlineEmphasis(title)}</h3>
        </div>
        {under ? <p className="b4-tr">{renderInlineEmphasis(under)}</p> : null}
        {audioCue}
      </div>
    )
  }
  if (appearance === 'culture') {
    return (
      <div className="b4-culture-head">
        <h2 lang={titleLang}>{renderInlineEmphasis(title)}</h2>
        {under ? <p className="b4-tr">{renderInlineEmphasis(under)}</p> : null}
      </div>
    )
  }
  return (
    <div className="b4-band">
      <h2 lang={titleLang}>{renderInlineEmphasis(title)}</h2>
      <BandCurve />
      {under ? <span className="b4-band-under">{renderInlineEmphasis(under)}</span> : null}
      {audioCue}
    </div>
  )
}
