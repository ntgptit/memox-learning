import { useState, type ReactNode } from 'react'

import { renderInlineEmphasis } from './book-inline-text.tsx'

export interface BookSampleLine {
  speaker?: string
  text: string
}

export function parseSampleLines(
  sampleLines?: readonly BookSampleLine[],
  sampleAnswer?: string,
): BookSampleLine[] {
  if (sampleLines && sampleLines.length > 0) {
    return sampleLines.map((line) => ({ speaker: line.speaker, text: line.text }))
  }
  if (!sampleAnswer) return []
  const trimmed = sampleAnswer.trim()
  if (trimmed.length === 0) return []

  const rawTurns = trimmed.includes('\n')
    ? trimmed.split(/\r?\n+/)
    : /\s+\/\s+/.test(trimmed) && trimmed.includes(':')
      ? trimmed.split(/\s+\/\s+/)
      : [trimmed]

  return rawTurns
    .map((turn) => turn.trim())
    .filter((turn) => turn.length > 0)
    .map((turn) => {
      const match = /^([^:]{1,20}):\s*(.+)$/.exec(turn)
      if (match && match[1] && match[2]) {
        return { speaker: match[1].trim(), text: match[2].trim() }
      }
      return { text: turn }
    })
}

export interface BookRevealDisclosureProps {
  itemId: string
  sampleLines?: readonly BookSampleLine[]
  sampleAnswer?: string
  showLabel: string
  hideLabel: string
}

export function BookRevealDisclosure({
  itemId,
  sampleLines,
  sampleAnswer,
  showLabel,
  hideLabel,
}: BookRevealDisclosureProps): ReactNode {
  const [open, setOpen] = useState(false)
  const lines = parseSampleLines(sampleLines, sampleAnswer)
  if (lines.length === 0) return null

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="eb-reveal-btn inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={`size-4 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
        <span>{open ? hideLabel : showLabel}</span>
      </button>
      {open ? (
        <div
          data-drill-sample={itemId}
          className="eb-sample-dialogue flex w-full flex-col gap-1.5 rounded-xl py-2.5 pr-3.5 pl-4 text-sm"
        >
          {lines.map((line, idx) => (
            <p key={idx} className="text-pretty leading-relaxed">
              {line.speaker ? <strong className="eb-accent-ink mr-1.5 font-bold">{renderInlineEmphasis(line.speaker)}:</strong> : null}
              <span>{renderInlineEmphasis(line.text)}</span>
            </p>
          ))}
        </div>
      ) : null}
    </div>
  )
}
