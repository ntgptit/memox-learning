import { z } from 'zod'

import { scopedIdSchema } from '../ids.ts'
import { type EbookCueTableCell, type EbookCueTableLayout, cueTableCellText } from './cue-table-cells.ts'

export const tableColumnGroupSchema = z.object({
  label: z.string().trim(),
  span: z.number().int().min(1),
})

export const tableRowGroupIdSchema = scopedIdSchema.refine((id) => !id.includes(':'), 'group cannot use ":"')

export function tableRowGroupSpans(rows: ReadonlyArray<{ group?: string }>): number[] {
  const spans = rows.map(() => 1)
  let start = 0
  rows.forEach((row, idx) => {
    if (idx === 0) return
    const first = rows[start]
    if (row.group !== undefined && first?.group === row.group) {
      spans[start] = (spans[start] ?? 1) + 1
      spans[idx] = 0
      return
    }
    start = idx
  })
  return spans
}

export function tableRowSubGroupSpans(rows: ReadonlyArray<{ group?: string; subGroup?: string }>): number[] {
  const spans = rows.map(() => 1)
  let start = 0
  rows.forEach((row, idx) => {
    if (idx === 0) return
    const first = rows[start]
    if (row.subGroup !== undefined && first?.subGroup === row.subGroup && first?.group === row.group) {
      spans[start] = (spans[start] ?? 1) + 1
      spans[idx] = 0
      return
    }
    start = idx
  })
  return spans
}

export function refineCueTableSubGroups(
  payload: {
    layout?: EbookCueTableLayout
    headers: readonly string[]
    columnGroups?: ReadonlyArray<{ span: number }>
    rows: ReadonlyArray<{ group?: string; subGroup?: string; cells: readonly EbookCueTableCell[] }>
  },
  ctx: z.RefinementCtx,
): void {
  const layout = payload.layout ?? 'default'
  if (layout !== 'default') {
    if (payload.columnGroups !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['columnGroups'],
        message: `cue-table layout "${layout}" does not support columnGroups`,
      })
    }
    if (layout === 'two-col' && payload.headers.length !== 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['headers'],
        message: 'cue-table layout "two-col" requires exactly 2 headers',
      })
    }
    payload.rows.forEach((row, rowIdx) => {
      if (row.group !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', rowIdx, 'group'],
          message: `cue-table layout "${layout}" does not support row groups`,
        })
      }
      if (row.subGroup !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', rowIdx, 'subGroup'],
          message: `cue-table layout "${layout}" does not support row subGroups`,
        })
      }
    })
  }
  const closedSubGroups = new Set<string>()
  let previousKey: string | undefined
  let leadSecondCellText: string | undefined
  payload.rows.forEach((row, rowIdx) => {
    const key = row.subGroup !== undefined ? `${row.group ?? ''}::${row.subGroup}` : undefined
    if (key !== undefined) {
      if (key !== previousKey && closedSubGroups.has(key)) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', rowIdx, 'subGroup'],
          message: `rows of subGroup "${row.subGroup}" must be adjacent`,
        })
      }
      if (row.cells.length < 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', rowIdx, 'cells'],
          message: 'a row with subGroup requires at least two cells',
        })
      } else {
        const secondCell = row.cells[1]!
        const secondText = cueTableCellText(secondCell).trim()
        if (key !== previousKey) {
          leadSecondCellText = secondText
        } else {
          if (typeof secondCell !== 'string' && (secondCell.audioCue !== undefined || secondCell.vocabId !== undefined)) {
            ctx.addIssue({
              code: 'custom',
              path: ['rows', rowIdx, 'cells', 1],
              message: 'subGroup continuation cell cannot define audioCue or vocabId because it is spanned out',
            })
          }
          if (secondText !== '' && secondText !== leadSecondCellText) {
            ctx.addIssue({
              code: 'custom',
              path: ['rows', rowIdx, 'cells', 1],
              message: 'subGroup continuation cell text must be empty or match the lead row',
            })
          }
        }
      }
    } else {
      leadSecondCellText = undefined
    }
    if (previousKey !== undefined && previousKey !== key) closedSubGroups.add(previousKey)
    previousKey = key
  })
}

export function refineTableGroups(
  payload: { headers: readonly string[]; columnGroups?: ReadonlyArray<{ span: number }>; rows: ReadonlyArray<{ group?: string; cells: readonly unknown[] }> },
  ctx: z.RefinementCtx,
  isMergeableFirstCell: (cell: unknown) => boolean,
): void {
  if (payload.columnGroups !== undefined) {
    const covered = payload.columnGroups.reduce((sum, group) => sum + group.span, 0)
    if (covered !== payload.headers.length) {
      ctx.addIssue({ code: 'custom', path: ['columnGroups'], message: `columnGroups span ${String(covered)} columns but there are ${String(payload.headers.length)} headers` })
    }
  }
  const closedGroups = new Set<string>()
  let previous: string | undefined
  payload.rows.forEach((row, rowIdx) => {
    if (row.group !== undefined) {
      if (row.group !== previous && closedGroups.has(row.group)) {
        ctx.addIssue({ code: 'custom', path: ['rows', rowIdx, 'group'], message: `rows of group "${row.group}" must be adjacent` })
      }
      if (row.cells.length === 0 || !isMergeableFirstCell(row.cells[0])) {
        ctx.addIssue({ code: 'custom', path: ['rows', rowIdx, 'cells', 0], message: 'a grouped row starts with the cell that is merged across the group' })
      }
    }
    if (previous !== undefined && previous !== row.group) closedGroups.add(previous)
    previous = row.group
  })
}
