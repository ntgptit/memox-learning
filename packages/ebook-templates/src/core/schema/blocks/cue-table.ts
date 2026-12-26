import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { scopedIdSchema } from '../ids.ts'
import { TRANSLATION_PLACEMENTS, blockBaseSchema, widthPercentSchema } from './base.ts'
import { CUE_TABLE_LAYOUTS, type EbookCueTableCell, cueTableCellSchema } from './cue-table-cells.ts'
import { refineCueTableSubGroups, refineTableGroups, tableColumnGroupSchema, tableRowGroupIdSchema } from './table-groups.ts'

function refineCueTableSpans(
  payload: {
    headers: readonly string[]
    headerCells?: readonly EbookCueTableCell[]
    rows: ReadonlyArray<{ group?: string; subGroup?: string; cells: readonly EbookCueTableCell[] }>
  },
  ctx: z.RefinementCtx,
): void {
  const numCols = payload.headers.length
  const seenCellIds = new Set<string>()
  const checkCellId = (cell: EbookCueTableCell, path: Array<string | number>) => {
    if (typeof cell === 'string' || cell.cellId === undefined) return
    if (seenCellIds.has(cell.cellId)) {
      ctx.addIssue({ code: 'custom', path: [...path, 'cellId'], message: `duplicate cellId "${cell.cellId}" in cue-table` })
    }
    seenCellIds.add(cell.cellId)
  }

  if (payload.headerCells !== undefined) {
    let headerCols = 0
    payload.headerCells.forEach((cell, idx) => {
      checkCellId(cell, ['headerCells', idx])
      if (typeof cell !== 'string') {
        if ((cell.rowSpan ?? 1) > 1) {
          ctx.addIssue({ code: 'custom', path: ['headerCells', idx, 'rowSpan'], message: 'headerCells cannot span multiple rows' })
        }
        headerCols += cell.colSpan ?? 1
      } else {
        headerCols += 1
      }
    })
    if (headerCols !== numCols) {
      ctx.addIssue({
        code: 'custom',
        path: ['headerCells'],
        message: `headerCells cover ${String(headerCols)} columns but there are ${String(numCols)} headers`,
      })
    }
  }

  let hasExplicitSpans = false
  let hasRowGroups = false
  payload.rows.forEach((row, rowIdx) => {
    if (row.group !== undefined || row.subGroup !== undefined) hasRowGroups = true
    row.cells.forEach((cell, cellIdx) => {
      checkCellId(cell, ['rows', rowIdx, 'cells', cellIdx])
      if (typeof cell !== 'string' && (cell.rowSpan !== undefined || cell.colSpan !== undefined)) {
        hasExplicitSpans = true
      }
    })
  })

  if (!hasExplicitSpans) return

  if (hasRowGroups) {
    ctx.addIssue({
      code: 'custom',
      path: ['rows'],
      message: 'rowSpan/colSpan cannot be combined with row group or subGroup',
    })
    return
  }

  const numRows = payload.rows.length
  const occupied: boolean[][] = Array.from({ length: numRows }, () => Array.from({ length: numCols }, () => false))

  payload.rows.forEach((row, rowIdx) => {
    let col = 0
    row.cells.forEach((cell, cellIdx) => {
      while (col < numCols && occupied[rowIdx]![col]) col += 1
      const rs = typeof cell === 'string' ? 1 : (cell.rowSpan ?? 1)
      const cs = typeof cell === 'string' ? 1 : (cell.colSpan ?? 1)
      if (col >= numCols) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', rowIdx, 'cells', cellIdx],
          message: `row ${String(rowIdx)} has more cells than the ${String(numCols)} table columns`,
        })
        return
      }
      if (col + cs > numCols) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', rowIdx, 'cells', cellIdx, 'colSpan'],
          message: `colSpan ${String(cs)} from column ${String(col)} exceeds ${String(numCols)} columns`,
        })
      }
      if (rowIdx + rs > numRows) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', rowIdx, 'cells', cellIdx, 'rowSpan'],
          message: `rowSpan ${String(rs)} from row ${String(rowIdx)} exceeds ${String(numRows)} rows`,
        })
      }
      const rEnd = Math.min(numRows, rowIdx + rs)
      const cEnd = Math.min(numCols, col + cs)
      let overlapped = false
      for (let r = rowIdx; r < rEnd; r += 1) {
        for (let c = col; c < cEnd; c += 1) {
          if (occupied[r]![c]) overlapped = true
          occupied[r]![c] = true
        }
      }
      if (overlapped) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', rowIdx, 'cells', cellIdx],
          message: 'cell rowSpan/colSpan overlaps another spanned cell',
        })
      }
      col += cs
    })
    if (occupied[rowIdx]!.some((filled) => !filled)) {
      ctx.addIssue({
        code: 'custom',
        path: ['rows', rowIdx, 'cells'],
        message: `row ${String(rowIdx)} does not cover all ${String(numCols)} table columns`,
      })
    }
  })
}

export const cueTableBlockSchema = blockBaseSchema.extend({
  kind: z.literal('cue-table'),
  payload: z
    .object({
      caption: z.string().trim().min(1).optional(),
      badge: z.string().trim().min(1).max(60).optional(),
      footnote: z.string().trim().min(1).max(200).optional(),
      audioCue: ebookAudioCueSchema.optional(),
      layout: z.enum(CUE_TABLE_LAYOUTS).optional(),
      translationPlacement: z.enum(TRANSLATION_PLACEMENTS).optional(),
      widthPercent: widthPercentSchema,
      columnGroups: z.array(tableColumnGroupSchema).min(1).optional(),
      headers: z.array(z.string().trim().min(1)).min(1),
      headerCells: z.array(cueTableCellSchema).min(1).optional(),
      headerHidden: z.boolean().optional(),
      rowHeader: z.boolean().optional(),
      headerColumns: z.number().int().min(0).optional(),
      rows: z
        .array(
          z.object({
            lineId: scopedIdSchema,
            group: tableRowGroupIdSchema.optional(),
            subGroup: tableRowGroupIdSchema.optional(),
            cells: z.array(cueTableCellSchema),
          }),
        )
        .min(1),
    })
    .superRefine((payload, ctx) => {
      if (payload.headerColumns !== undefined && payload.headerColumns > payload.headers.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['headerColumns'],
          message: `headerColumns (${String(payload.headerColumns)}) cannot exceed the ${String(payload.headers.length)} table columns`,
        })
      }
      refineTableGroups(payload, ctx, () => true)
      refineCueTableSubGroups(payload, ctx)
      refineCueTableSpans(payload, ctx)
    }),
})
