import type { ReactNode } from 'react'

/** What the book draws around a text: the bars of a window, the buttons of a mail program, flowers. No words, so nothing to read out. */
function WindowParts(): ReactNode {
  return (
    <span aria-hidden="true" className="b4-window-parts">
      <span className="b4-window-bar"><i /><b /><i /><i /></span>
      <span className="b4-window-scroll"><i>{'\u25b2'}</i><b /><i>{'\u25bc'}</i><i>{'\u2af6'}</i></span>
    </span>
  )
}

const ALIGN = [[14, 9, 14, 9], [14, 9, 14, 9], [14, 9, 14, 9], [14, 14, 14, 14]]

function MailTools(): ReactNode {
  return (
    <span aria-hidden="true" className="b4-mail-tools">
      <span className="b4-mail-select">{'\uad74\ub9bc'}<i>{'\u25be'}</i></span>
      <span className="b4-mail-select" data-small="">10<i>{'\u25be'}</i></span>
      <b>B</b>
      <em>I</em>
      <u>U</u>
      <b>A</b>
      <svg viewBox="0 0 150 16" fill="none" stroke="currentColor" strokeWidth="1.4">
        {[0, 1].map((at) => <path key={at} d={`M${at * 22 + 6} 4h11M${at * 22 + 6} 8h11M${at * 22 + 6} 12h11M${at * 22 + 1} 4h2M${at * 22 + 1} 8h2M${at * 22 + 1} 12h2`} />)}
        {ALIGN.map((widths, at) => {
          const start = 52 + at * 22
          return <path key={at} d={widths.map((width, row) => `M${at === 2 ? start + 14 - width : at === 1 ? start + (14 - width) / 2 : start} ${3 + row * 3}h${width}`).join('')} />
        })}
        <path d="M142 8h8" strokeWidth="2" />
      </svg>
    </span>
  )
}

function Rose({ x, y, turn = 0 }: { x: number; y: number; turn?: number }): ReactNode {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d="M-14 9c-6 1-9 6-8 10 6 1 10-2 11-6zM11 11c2 5 7 7 11 5 0-5-4-9-9-8z" fill="#7cc24a" />
      <path d="M0-16l6 5 8-2 1 8 6 5-6 6 0 8-8 0-7 5-7-5-8 0 0-8-6-6 6-5 1-8 8 2z" fill="#e63b45" />
      <path d="M-1 1c3-3 6 1 3 4s-9 1-8-5 9-9 14-3 1 14-7 14" />
    </g>
  )
}

function Flowers(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 500 300" preserveAspectRatio="none" className="b4-flowers" fill="none" stroke="#1c1c1c" strokeWidth="1.2">
      <path d="M2 2h26c0 16-10 30-26 34z" fill="#f7b32b" />
      <path d="M2 2h16c0 10-6 18-16 21z" fill="#fbd45c" />
      <path d="M498 2h-34c0 20 14 34 34 38z" fill="#f7b32b" />
      <path d="M498 2h-20c0 12 8 20 20 23z" fill="#fbd45c" />
      <Rose x={36} y={50} />
      <path d="M2 112c10-2 14-8 14-14M16 98c-8-8-10-2-8 2s8 0 8-2zm0 0c4-8 14-8 16-3s-10 8-16 3zM498 44c-6 6-6 12-2 16M484 50c-6-4-10 0-8 4s8 0 8-4zm0 0c4-6 12-4 12 0s-8 4-12 0z" fill="#7cc24a" />
      <Rose x={476} y={278} turn={12} />
    </svg>
  )
}

export function PaperParts({ look }: { look?: string }): ReactNode {
  if (look === 'window') return <WindowParts />
  if (look === 'invitation') return <Flowers />
  return null
}

export { MailTools }
