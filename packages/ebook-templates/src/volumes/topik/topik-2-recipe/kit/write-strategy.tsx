import { useRef, type ReactNode } from 'react'

import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { stripInlineEmphasis } from '../../../../core/schema/inline-text.ts'
import {
  WONGOJI_COLS,
  buildWongojiModelRows,
  splitWongojiGraphemes,
  type WongojiCell,
} from '../../../../core/schema/wongoji.ts'
import type { WriteSurfaceRenderProps, WriteSurfaceStrategy } from '../../../../core/strategies/contracts.ts'

export function countWongojiChars(text: string): number {
  const clean = stripInlineEmphasis(text)
  return splitWongojiGraphemes(clean.replace(/\r\n?/g, '\n').replace(/\n/g, '')).length
}

function buildWongojiRows(text: string, minRows: number): string[][] {
  const normalized = text.replace(/\r\n?/g, '\n')
  const paragraphs = normalized.split('\n')
  const rows: string[][] = []

  for (const para of paragraphs) {
    const chars = splitWongojiGraphemes(para)
    if (chars.length === 0) {
      rows.push(Array.from({ length: WONGOJI_COLS }, () => ''))
      continue
    }
    for (let offset = 0; offset < chars.length; offset += WONGOJI_COLS) {
      const slice = chars.slice(offset, offset + WONGOJI_COLS)
      while (slice.length < WONGOJI_COLS) slice.push('')
      rows.push(slice)
    }
  }

  const targetRows = Math.max(minRows, rows.length)
  while (rows.length < targetRows) {
    rows.push(Array.from({ length: WONGOJI_COLS }, () => ''))
  }
  return rows
}

function renderWongojiCellContent(cell: WongojiCell): ReactNode {
  const anchors = cell.anchorIds
  if (!anchors || anchors.length <= 1) return cell.text
  return (
    <>
      {anchors.slice(1).map((anchorId) => (
        <span key={anchorId} data-evidence-anchor={anchorId} className="pointer-events-none absolute inset-0" />
      ))}
      {cell.text}
    </>
  )
}

function WongojiWriteInput({
  value,
  onChange,
  surface,
  mode,
  status,
  disabled,
  ariaLabel,
  describedBy,
  lang,
  minChars,
  maxChars,
  sampleAnswer,
  displayModelInGrid,
  exampleGridLabel,
  exampleGridText,
}: WriteSurfaceRenderProps): ReactNode {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const isWongoji = surface === 'notebook' && mode === 'crafted'

  if (!isWongoji) {
    const isShortWrite = surface !== 'notebook' && minChars === undefined && maxChars === undefined
    return (
      <div className="flex flex-col gap-2">
        {exampleGridText ? (
          <div data-wongoji-example-strip="" className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            {exampleGridLabel ? <span className="mr-2 font-semibold">{renderInlineEmphasis(exampleGridLabel)}</span> : null}
            <span>{renderInlineEmphasis(exampleGridText)}</span>
          </div>
        ) : null}
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          aria-label={stripInlineEmphasis(ariaLabel)}
          aria-describedby={describedBy}
          lang={lang}
          aria-invalid={status === 'incorrect' || undefined}
          data-ebook-write={surface}
          rows={isShortWrite ? 2 : 3}
          className={`tr-write-plain tr-serif w-full resize-y border px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70 ${
            isShortWrite ? 'min-h-16 leading-6' : 'min-h-24 leading-7'
          }`}
        />
      </div>
    )
  }

  if (displayModelInGrid === true && sampleAnswer !== undefined) {
    const modelRows = buildWongojiModelRows(sampleAnswer, 4)
    const plainModel = stripInlineEmphasis(sampleAnswer)
    return (
      <div data-wongoji-model="true" className="flex flex-col gap-2">
        <p className="sr-only">{plainModel}</p>
        <div
          data-wongoji-grid=""
          aria-hidden="true"
          className="tr-wongoji-sheet flex flex-col gap-1.5 border p-1.5 sm:p-2.5"
        >
          {modelRows.map((cells, rowIdx) => (
            <div key={rowIdx} className="tr-wongoji-row grid grid-cols-10 border-t border-l sm:grid-cols-20">
              {cells.map((cell, colIdx) => (
                <span
                  key={colIdx}
                  data-wongoji-cell=""
                  data-evidence-anchor={cell.anchorIds?.[0]}
                  className={`tr-wongoji-cell tr-serif relative flex aspect-square items-center justify-center border-r border-b leading-none ${
                    cell.text.length > 1 ? 'text-xs tracking-tighter sm:text-sm' : 'text-sm sm:text-base'
                  }`}
                >
                  {renderWongojiCellContent(cell)}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    )
  }

  const targetChars = Math.max(minChars ?? 0, maxChars ?? 0, countWongojiChars(value))
  const minRows = Math.min(20, Math.max(4, Math.ceil(targetChars / WONGOJI_COLS)))
  const rows = buildWongojiRows(value, minRows)
  const exampleRows = exampleGridText ? buildWongojiModelRows(exampleGridText, 2) : null

  return (
    <div className="flex flex-col gap-3">
      {exampleRows ? (
        <div data-wongoji-example-strip="" className="flex flex-col gap-1.5">
          {exampleGridLabel ? (
            <p className="eb-muted-ink text-xs font-medium">{renderInlineEmphasis(exampleGridLabel)}</p>
          ) : null}
          <p className="sr-only">{stripInlineEmphasis(exampleGridText)}</p>
          <div aria-hidden="true" className="tr-wongoji-sheet tr-wongoji-example-sheet flex flex-col gap-1 border p-1.5 sm:p-2">
            {exampleRows.map((cells, rowIdx) => (
              <div key={rowIdx} className="tr-wongoji-row grid grid-cols-10 border-t border-l sm:grid-cols-20">
                {cells.map((cell, colIdx) => (
                  <span
                    key={colIdx}
                    data-wongoji-cell=""
                    data-evidence-anchor={cell.anchorIds?.[0]}
                    className={`tr-wongoji-cell tr-serif relative flex aspect-square items-center justify-center border-r border-b leading-none ${
                      cell.text.length > 1 ? 'text-xs tracking-tighter sm:text-sm' : 'text-sm sm:text-base'
                    }`}
                  >
                    {renderWongojiCellContent(cell)}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div
        data-wongoji-grid=""
        aria-hidden="true"
        onClick={() => textareaRef.current?.focus()}
        className="tr-wongoji-sheet flex cursor-text flex-col gap-1.5 border p-1.5 sm:p-2.5"
      >
        {rows.map((cells, rowIdx) => (
          <div key={rowIdx} className="tr-wongoji-row grid grid-cols-10 border-t border-l sm:grid-cols-20">
            {cells.map((ch, colIdx) => (
              <span
                key={colIdx}
                data-wongoji-cell=""
                className="tr-wongoji-cell tr-serif flex aspect-square items-center justify-center border-r border-b text-sm leading-none sm:text-base"
              >
                {ch}
              </span>
            ))}
          </div>
        ))}
      </div>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        aria-label={stripInlineEmphasis(ariaLabel)}
        aria-describedby={describedBy}
        lang={lang}
        aria-invalid={status === 'incorrect' || undefined}
        data-ebook-write="wongoji"
        rows={3}
        className="tr-write-plain tr-serif min-h-20 w-full resize-y border px-3 py-2 text-base leading-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70"
      />
    </div>
  )
}

export const wongojiWriteStrategy: WriteSurfaceStrategy = {
  id: 'wongoji',
  countChars: countWongojiChars,
  Container: ({ surface, mode, children }) => (
    <div data-write-surface={surface === 'notebook' && mode === 'crafted' ? 'wongoji' : surface} className="flex flex-col gap-4">
      {children}
    </div>
  ),
  Input: WongojiWriteInput,
}
