import { useId, useState, type ReactNode } from 'react'

import { BookWriteArea } from '../../../../core/primitives/book-write-area.tsx'
import type { WriteSurfaceRenderProps, WriteSurfaceStrategy } from '../../../../core/strategies/contracts.ts'
import { notebookWriteStrategy } from '../../../../core/strategies/write-notebook.tsx'

/** A question the book only wants to be talked about: the answer line stays closed until the learner asks for it. */
function SpokenAnswer({ value, onChange, ariaLabel, describedBy, disabled, lang }: WriteSurfaceRenderProps): ReactNode {
  const [asked, setAsked] = useState(false)
  const areaId = useId()
  const open = asked || value.length > 0
  return (
    <div className="b4-spoken">
      <button type="button" aria-expanded={open} aria-controls={areaId} aria-label={ariaLabel} onClick={() => setAsked(!open)} className="b4-spoken-button">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="m4 20 1-4.5L16.5 4 20 7.5 8.5 19 4 20ZM14 6.5l3.5 3.5" />
        </svg>
      </button>
      <div id={areaId} hidden={!open} className="b4-spoken-area">
        {open ? <BookWriteArea value={value} onChange={onChange} ariaLabel={ariaLabel} describedBy={describedBy} disabled={disabled} lang={lang} /> : null}
      </div>
    </div>
  )
}

const NOTEBOOK_LINES = 11

export const printedWriteSurface: WriteSurfaceStrategy = {
  id: 'korean-general-book-4-write',
  countChars: notebookWriteStrategy.countChars,
  Container: ({ surface, children }) => (
    <div data-write-surface={surface} className={surface === 'default' ? 'b4-write' : 'b4-write b4-write-lined'}>
      {surface === 'notebook' ? <span aria-hidden="true" className="b4-rings" /> : null}
      {children}
    </div>
  ),
  Input: (props) => {
    const { surface, lines } = props
    if (surface === 'default' && lines === undefined) return <SpokenAnswer {...props} />
    const shown = lines ?? (surface === 'notebook' ? NOTEBOOK_LINES : 3)
    return (
      <div className="b4-paper" style={{ '--b4-lines': shown } as React.CSSProperties}>
        <BookWriteArea
          value={props.value}
          surface="notebook"
          lines={shown}
          status={props.status}
          disabled={props.disabled}
          ariaLabel={props.ariaLabel}
          describedBy={props.describedBy}
          lang={props.lang}
          onChange={props.onChange}
        />
      </div>
    )
  },
}
