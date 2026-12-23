import type { ReactNode } from 'react'

/** A newspaper clipping: the sheet opens with an empty title line and a rule, as printed pages show a masthead. */
export function NewsFrame({ hook, children }: { hook: 'item' | 'headlines'; children: ReactNode }): ReactNode {
  return (
    <div data-kgiu-news={hook} className="kgiu-news-frame flex flex-col">
      <div aria-hidden="true" data-news-masthead="" className="kgiu-news-masthead flex items-center justify-between">
        <span className="kgiu-news-title" />
        <span className="kgiu-news-date" />
      </div>
      {children}
    </div>
  )
}
