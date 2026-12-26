import type { ReactNode } from 'react'

import { useHost } from '../kit/context.tsx'
import { BookBlankInput, BookCheckToggle, BookGradeBadge, BookTableCellText, BookTableColumnGroupRow, BookTableColumnWidths, BookTableGroupLabel, sizeOfTexts, stackedCellProps, tableColumns, useTableFit, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import {
  EXERCISE_TABLE_CHECKED,
  tableCellColumns,
  tableRowGroupSpans,
  translationKey,
  type EbookAnswerValue,
  type EbookExerciseBlock,
  type EbookItemGradeStatus,
  type ExerciseTableCell,
} from '../schema/index.ts'
import { resolveTranslation } from './translation-text.ts'

type ExerciseTableBlock = Extract<EbookExerciseBlock, { kind: 'exercise-table' }>
type CheckCell = Extract<ExerciseTableCell, { kind: 'check' }>

const CELL_CLASS = 'border-r border-[var(--eb-paper-edge)] px-2 py-2 align-middle last:border-r-0 sm:px-2.5 sm:py-2.5'
const HEAD_CELL_CLASS = 'border-r border-[var(--eb-paper-edge)] px-2 py-2 font-bold last:border-r-0 sm:whitespace-nowrap sm:px-2.5 sm:py-2.5'

function isTicked(value: EbookAnswerValue | undefined): boolean {
  return value?.kind === 'choice' && value.optionIds.includes(EXERCISE_TABLE_CHECKED)
}

export function ExerciseTableView({
  block,
  label,
  answersByItem,
  statusOf,
  spacingNoteOf,
  lockedOf,
  onAnswer,
}: {
  block: ExerciseTableBlock
  label: string
  answersByItem: Readonly<Record<string, EbookAnswerValue | undefined>>
  statusOf: (itemId: string) => EbookItemGradeStatus | undefined
  spacingNoteOf?: (itemId: string) => string | undefined
  lockedOf: (itemId: string) => boolean
  onAnswer: (itemId: string, value: EbookAnswerValue) => void
}): ReactNode {
  const host = useHost()
  const { headers, rows, columnGroups, columnWeights, headerHidden } = block.payload
  const spans = tableRowGroupSpans(rows)
  const cellColumns = tableCellColumns(rows)
  const { frameRef, frameProps } = useTableFit()
  const columns = tableColumns(
    headers,
    (colIdx) => {
      const cells = rows.flatMap((row, rowIdx) => row.cells.filter((_, cellIdx) => cellColumns[rowIdx]?.[cellIdx] === colIdx))
      const size = sizeOfTexts(cells.map((cell) => (cell.kind === 'static' ? cell.text : '')))
      return size === 'short' && cells.some((cell) => cell.kind === 'input') ? 'half' : size
    },
    columnGroups,
  )

  const groupSiblings = (rowCells: readonly ExerciseTableCell[], cell: CheckCell) =>
    cell.exclusiveGroup === undefined
      ? []
      : rowCells.filter((other): other is CheckCell => other.kind === 'check' && other.itemId !== cell.itemId && other.exclusiveGroup === cell.exclusiveGroup)
  const checkLocked = (rowCells: readonly ExerciseTableCell[], cell: CheckCell) =>
    lockedOf(cell.itemId) || groupSiblings(rowCells, cell).some((other) => lockedOf(other.itemId) && isTicked(answersByItem[other.itemId]))

  const toggle = (rowCells: readonly ExerciseTableCell[], cell: CheckCell) => {
    if (checkLocked(rowCells, cell)) return
    if (isTicked(answersByItem[cell.itemId])) {
      onAnswer(cell.itemId, { kind: 'choice', optionIds: [] })
      return
    }
    for (const other of groupSiblings(rowCells, cell)) {
      if (isTicked(answersByItem[other.itemId])) onAnswer(other.itemId, { kind: 'choice', optionIds: [] })
    }
    onAnswer(cell.itemId, { kind: 'choice', optionIds: [EXERCISE_TABLE_CHECKED] })
  }

  return (
    <div ref={frameRef} {...frameProps} data-exercise-table="" tabIndex={0} role="region" aria-label={stripInlineEmphasis(label)} className="overflow-x-auto rounded-lg border border-[var(--eb-paper-edge)]">
      <table className="w-full border-collapse text-left text-sm">
        <BookTableColumnWidths weights={columnWeights} />
        <thead>
          <BookTableColumnGroupRow groups={columnGroups} rowClassName="eb-table-head border-b border-[var(--eb-paper-edge)]" cellClassName={HEAD_CELL_CLASS} />
          <tr className={headerHidden ? 'sr-only' : 'eb-table-head border-b border-[var(--eb-paper-edge)]'}>
            {headers.map((header, idx) =>
              header === '' ? (
                <td key={`empty-${String(idx)}`} className={HEAD_CELL_CLASS} />
              ) : (
                <th key={`${header}-${String(idx)}`} className={HEAD_CELL_CLASS}>
                  {renderInlineEmphasis(header)}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIdx) => {
            const span = spans[rowIdx] ?? 1
            const rowLabel = row.cells.flatMap((cell) => (cell.kind === 'static' && cell.text.trim() !== '' ? [cell.text.trim()] : [])).join(' ')
            return (
              <tr key={row.rowId} className="border-b border-[var(--eb-paper-edge)] last:border-b-0">
                {row.cells.map((cell, cellIdx) => {
                  if (cellIdx === 0 && span === 0) return null
                  const colIdx = cellColumns[rowIdx]?.[cellIdx] ?? cellIdx
                  const headerLabel = headers[colIdx] || (cell.kind === 'static' ? '' : rowLabel)
                  if (cell.kind === 'static') {
                    const merged = cellIdx === 0 && row.group !== undefined
                    const translated =
                      merged && row.group !== undefined
                        ? resolveTranslation(host, translationKey.rowGroup(block.blockId, row.group), cell.text)
                        : undefined
                    return (
                      <td key={`s-${String(cellIdx)}`} {...stackedCellProps(columns[colIdx], colIdx)} data-cell="static" data-cell-tone={cell.tone} rowSpan={merged && span > 1 ? span : cell.rowSpan} colSpan={cell.colSpan} className={`${CELL_CLASS} font-medium`}>
                        <BookTableCellText text={cell.text}>
                          {merged ? <BookTableGroupLabel translated={translated} translationLang={host.translationLang}>{renderInlineEmphasis(cell.text)}</BookTableGroupLabel> : renderInlineEmphasis(cell.text)}
                        </BookTableCellText>
                      </td>
                    )
                  }
                  if (cell.kind === 'check') {
                    return (
                      <td key={cell.itemId} {...stackedCellProps(columns[colIdx], colIdx)} data-cell="check" className={`${CELL_CLASS} text-center`}>
                        <BookCheckToggle
                          checked={isTicked(answersByItem[cell.itemId])}
                          ariaLabel={`${rowLabel} ${headerLabel}`.trim()}
                          disabled={checkLocked(row.cells, cell)}
                          onToggle={() => toggle(row.cells, cell)}
                        />
                      </td>
                    )
                  }
                  const answer = answersByItem[cell.itemId]
                  const st = statusOf(cell.itemId)
                  const spacingNote = spacingNoteOf?.(cell.itemId)
                  const spacingId = spacingNote !== undefined ? `seg-space-${cell.itemId}` : undefined
                  return (
                    <td key={cell.itemId} {...stackedCellProps(columns[colIdx], colIdx)} data-cell="input" data-cell-tone={cell.tone} data-grade-status={st} rowSpan={cell.rowSpan} colSpan={cell.colSpan} className={CELL_CLASS}>
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {cell.leadText ? <span data-cell-lead="">{renderInlineEmphasis(cell.leadText)}</span> : null}
                          <BookBlankInput
                            value={answer?.kind === 'text' ? answer.value : ''}
                            ariaLabel={`${headerLabel} ${cell.itemId}`.trim()}
                            describedBy={spacingId}
                            status={st}
                            disabled={lockedOf(cell.itemId)}
                            fullWidth
                            onChange={(nextVal) => onAnswer(cell.itemId, { kind: 'text', value: nextVal })}
                          />
                          {cell.tailText ? <span data-cell-tail="">{renderInlineEmphasis(cell.tailText)}</span> : null}
                          <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
                        </div>
                        {spacingNote !== undefined ? (
                          <p id={spacingId} data-spacing-note={cell.itemId} className="eb-revealed-answer">
                            {host.t('ebook.exercise.spacingNote')}: {renderInlineEmphasis(spacingNote)}
                          </p>
                        ) : null}
                      </div>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
