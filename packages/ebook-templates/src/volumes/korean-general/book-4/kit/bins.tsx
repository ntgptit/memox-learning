import type { ReactNode } from 'react'

import type { ExampleBoxLineView } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'

const RIBS = [30, 38, 62, 70]

/** The dustbin of the book: it looks at the reader and holds the number of its advice. */
function Bin({ number }: { number: number }): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 102 106" className="b4-bin">
      <g fill="none" stroke="#4b4a33" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path fill="#f2c8a0" d="M18 52C10 60 8 58 2 56l4 4-5 1 7 2c6 2 10-1 13-5ZM84 52c8 8 10 6 16 4l-4 4 5 1-7 2c-6 2-10-1-13-5Z" />
        <path fill="#a9b27c" d="M20 96c-6 2-6 8 0 8h14l2-8ZM82 96c6 2 6 8 0 8H68l-2-8Z" />
        <path fill="#bcc58d" d="M17 42l6 60h56l6-60Z" />
        <path d={RIBS.map((x) => `M${String(x)} 60c-2 12-1 26 1 38`).join('')} />
        <path fill="#c9d19c" d="M13 22C13 8 89 8 89 22v20c-8 12-68 12-76 0Z" />
        <path d="M13 24c8 11 68 11 76 0" />
        <path fill="#8a5a44" d="M38 3h26v8H38Z" />
        <path fill="#c9d19c" d="M44 56c0 10 14 10 14 0Z" />
      </g>
      <g fill="#ffffff" stroke="#4b4a33" strokeWidth="1.4">
        <ellipse cx="42" cy="38" rx="9.5" ry="12.5" />
        <ellipse cx="60" cy="38" rx="9.5" ry="12.5" />
      </g>
      <g fill="#1c1c1c">
        <ellipse cx="45.5" cy="39" rx="4.5" ry="7" />
        <ellipse cx="56.5" cy="39" rx="4.5" ry="7" />
      </g>
      <circle cx="51" cy="83" r="16" fill="#e0641c" />
      <text x="51" y="91" textAnchor="middle" fill="#ffffff" fontWeight="700" fontSize="22">{number}</text>
    </svg>
  )
}

/** Advice in a grey box, each under its bin. */
export function BinList({ title, lines, translationLang }: { title?: string; lines: readonly ExampleBoxLineView[]; translationLang?: string }): ReactNode {
  return (
    <div className="b4-bins">
      {title ? <p className="b4-bins-title">{renderInlineEmphasis(title)}</p> : null}
      <ol>
        {lines.map((line, idx) => (
          <li key={line.lineId}>
            <Bin number={idx + 1} />
            <span lang={line.explanationLang} className="b4-bin-words">{renderInlineEmphasis(line.text)}</span>
            {line.translation ? <span lang={translationLang} className="b4-tr">{renderInlineEmphasis(line.translation)}</span> : null}
          </li>
        ))}
      </ol>
    </div>
  )
}
