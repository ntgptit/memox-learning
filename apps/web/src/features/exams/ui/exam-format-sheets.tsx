import { cn } from '@/shared/lib/utils'

const HEAD = 'M0 26V10A10 10 0 0 1 10 0h96a10 10 0 0 1 10 10v16z'
const SHEET = 'shrink-0 w-auto drop-shadow-md'

const ANSWERS = [1, 3, 0, 2, 1, 0, 3, 2, 2, 1, 3, 0] as const
const CHOICE_COUNT = 4
const ANSWER_COLUMNS = 2

export function AnswerSheet({ part, className }: { part?: string; className?: string }) {
  return (
    <svg data-slot="answer-sheet" data-part={part} data-object="" aria-hidden="true" viewBox="0 0 132 160" className={cn(SHEET, className)}>
      <g transform="translate(66 80) rotate(6) translate(-58 -74)">
        <rect width="116" height="148" rx="10" className="fill-card stroke-pillar-exam-foreground/20" />
        <g className="scheme-paper">
          <path d={HEAD} className="fill-pillar-exam-foreground" />
          <text x="9" y="13" dominantBaseline="central" fontSize="12" fontWeight="600" lang="ko" className="fill-primary-foreground">
            답안지
          </text>
        </g>
        {ANSWERS.map((answer, question) => (
          <g key={question} transform={`translate(${question % ANSWER_COLUMNS === 0 ? 14 : 66} ${44 + 17 * Math.floor(question / ANSWER_COLUMNS)})`}>
            {Array.from({ length: CHOICE_COUNT }, (_, choice) =>
              choice === answer ? (
                <circle key={choice} cx={choice * 12} r="4" className="fill-pillar-exam-foreground" />
              ) : (
                <circle key={choice} cx={choice * 12} r="3.4" fill="none" strokeWidth="1.2" className="stroke-pillar-exam-foreground/45" />
              ),
            )}
          </g>
        ))}
      </g>
    </svg>
  )
}

const CELL = 18
const COLUMNS = 5
const ROWS = 6
const SYLLABLES = [
  { text: '한', column: 1, row: 0 },
  { text: '국', column: 2, row: 0 },
  { text: '의', column: 3, row: 0 },
  { text: '사', column: 0, row: 1 },
  { text: '계', column: 1, row: 1 },
  { text: '절', column: 2, row: 1 },
  { text: '은', column: 3, row: 1 },
  { text: '저', column: 0, row: 2 },
  { text: '마', column: 1, row: 2 },
  { text: '다', column: 2, row: 2 },
] as const
const GRID_LINES = [
  ...Array.from({ length: COLUMNS + 1 }, (_, column) => `M${column * CELL} 0v${ROWS * CELL}`),
  ...Array.from({ length: ROWS + 1 }, (_, row) => `M0 ${row * CELL}h${COLUMNS * CELL}`),
].join('')

export function WritingSheet({ part, className }: { part?: string; className?: string }) {
  return (
    <svg data-slot="writing-sheet" data-part={part} data-object="" aria-hidden="true" viewBox="0 0 152 160" className={cn(SHEET, className)}>
      <g transform="translate(65.5 80) rotate(6) translate(-58 -74)">
        <rect width="116" height="148" rx="10" className="fill-card stroke-accent-foreground/20" />
        <path d={HEAD} className="fill-primary" />
        <text x="9" y="13" dominantBaseline="central" fontSize="12" fontWeight="600" lang="ko" className="fill-primary-foreground">
          쓰기
        </text>
        <g transform="translate(13 33)">
          <path d={GRID_LINES} fill="none" className="stroke-accent-foreground/30" />
          {SYLLABLES.map(({ text, column, row }) => (
            <text key={text} x={(column + 0.5) * CELL} y={(row + 0.5) * CELL} textAnchor="middle" dominantBaseline="central" fontSize="12" fontWeight="500" lang="ko" className="fill-foreground">
              {text}
            </text>
          ))}
        </g>
      </g>
      <g transform="translate(90.7 88.9) rotate(136) scale(0.4842) translate(-17 -178)">
        <path d="M7 22h20v122H7z" fill="var(--clay-pop)" />
        <path d="M20 22h7v122h-7z" className="fill-object opacity-40" />
        <path d="M7 22h7v122H7z" fill="var(--clay-pop-deep)" />
        <path d="M7 144h20l-10 34z" fill="var(--still-paper)" />
        <path d="M13.4 166h7.2L17 178z" className="fill-foreground" />
        <path d="M7 12a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v6H7z" fill="var(--still-ink-soft)" />
        <path d="M7 16h20v8H7z" className="fill-object-sheet-mark" />
      </g>
    </svg>
  )
}
