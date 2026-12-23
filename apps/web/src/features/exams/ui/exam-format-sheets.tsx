import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

const PAPER = 'M7 0h32l15 15v46a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7z'
const FOLDED_CORNER = 'M39 0v10a5 5 0 0 0 5 5h10'

const ANSWERS = [1, 3, 0, 2] as const
const CHOICE_COUNT = 4

const SYLLABLES = ['한', '국', '어'] as const
const CELL = 12.67
const GRID_LINES = 'M8 21.5h38v37.5H8zM20.67 21.5v37.5M33.33 21.5v37.5M8 34h38M8 46.5h38'

interface SheetProps {
  part?: string
  className?: string
}

interface LineSheetProps extends SheetProps {
  slot: string
  outline: string
  heading: string
  children: ReactNode
}

function LineSheet({ slot, part, className, outline, heading, children }: LineSheetProps) {
  return (
    <svg data-slot={slot} data-part={part} data-object="" aria-hidden="true" viewBox="0 0 62 74" className={cn('w-auto shrink-0', className)}>
      <g transform="translate(31 37) rotate(6) translate(-27 -34)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={PAPER} className="fill-card/60" />
        <g strokeWidth="1.4" className={cn('opacity-50', outline)}>
          <path d={PAPER} />
          <path d={FOLDED_CORNER} />
        </g>
        <path d="M8 12h16" strokeWidth="3.2" className={heading} />
        {children}
      </g>
    </svg>
  )
}

export function AnswerSheet(props: SheetProps) {
  return (
    <LineSheet slot="answer-sheet" outline="stroke-pillar-exam-foreground" heading="stroke-pillar-exam-foreground/70" {...props}>
      {ANSWERS.map((answer, question) => (
        <g key={question} transform={`translate(0 ${25 + 10 * question})`}>
          <path d="M8 0h5" strokeWidth="2" className="stroke-pillar-exam-foreground/45" />
          {Array.from({ length: CHOICE_COUNT }, (_, choice) =>
            choice === answer ? (
              <circle key={choice} cx={20.5 + 8.4 * choice} r="3.1" className="fill-pillar-exam-foreground" />
            ) : (
              <circle key={choice} cx={20.5 + 8.4 * choice} r="2.6" strokeWidth="1.1" className="stroke-pillar-exam-foreground/50" />
            ),
          )}
        </g>
      ))}
    </LineSheet>
  )
}

export function WritingSheet(props: SheetProps) {
  return (
    <LineSheet slot="writing-sheet" outline="stroke-accent-foreground" heading="stroke-accent-foreground/70" {...props}>
      <path d={GRID_LINES} strokeWidth="1.1" className="stroke-accent-foreground/35" />
      {SYLLABLES.map((syllable, column) => (
        <text key={syllable} x={8 + CELL * (column + 0.5)} y="28.1" textAnchor="middle" dominantBaseline="central" fontSize="9.5" fontWeight="600" lang="ko" className="fill-accent-foreground">
          {syllable}
        </text>
      ))}
    </LineSheet>
  )
}
