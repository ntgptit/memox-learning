import { z } from 'zod'

import { ebookAudioCueSchema } from './audio.ts'
import { chartPayloadSchema } from './chart.ts'
import { customTypeIdSchema, mediaAssetIdSchema, scopedIdSchema } from './ids.ts'
import { parseInlineNodes, type InlineNode } from './inline-text.ts'
import { countWongojiPackedRows } from './wongoji.ts'

export const BLOCK_REGIONS = ['header', 'main', 'left-col', 'right-col', 'sidebar', 'footer'] as const
export type EbookBlockRegion = (typeof BLOCK_REGIONS)[number]
export const blockRegionSchema = z.enum(BLOCK_REGIONS)

export const blockFrameSchema = z.object({
  frameId: scopedIdSchema,
  kind: z.string().trim().min(1),
  column: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  label: z.string().trim().min(1).optional(),
  continued: z.boolean().optional(),
})
export type EbookBlockFrame = z.infer<typeof blockFrameSchema>

const blockBaseSchema = z.object({
  blockId: scopedIdSchema,
  region: blockRegionSchema.optional(),
  appearance: z.string().trim().min(1).optional(),
  frame: blockFrameSchema.optional(),
  fallbackText: z.string().trim().min(1).optional(),
})

/** Number the book prints beside the instruction of an exercise, as in `1`; its only question is then left unnumbered. */
const exerciseNumberSchema = z.string().trim().min(1).max(4).optional()

const exerciseBaseSchema = blockBaseSchema.extend({
  exerciseNumber: exerciseNumberSchema,
  exerciseVersion: z.number().int().min(1),
})

export const exerciseItemSourceFields = {
  sourceLabel: z.string().trim().min(1).max(8).optional(),
  continuedFrom: z.string().trim().min(1).max(16).optional(),
  materialBlockIds: z.array(scopedIdSchema).min(1).max(6).optional(),
  sourceCitation: z.string().trim().min(1).max(80).optional(),
}

export const flagCodeSchema = z.string().trim().min(2).max(8)

export const vocabEntrySchema = z.object({
  vocabId: scopedIdSchema,
  term: z.string().trim().min(1),
  romanization: z.string().trim().min(1).optional(),
  pronunciation: z.string().trim().min(1).optional(),
  partOfSpeech: z.string().trim().min(1).optional(),
  audioCue: ebookAudioCueSchema.optional(),
  assetId: mediaAssetIdSchema.optional(),
  flagCode: flagCodeSchema.optional(),
  srsEligible: z.boolean().optional(),
  /** Printed vocabulary table: columns the cell of this word covers. */
  colSpan: z.number().int().min(2).max(5).optional(),
  /** Printed vocabulary table: the word opens a new row and leaves the rest of the row before it empty. */
  startsRow: z.literal(true).optional(),
})

export const highlightedTermSchema = z.object({
  vocabId: scopedIdSchema,
  term: z.string().trim().min(1),
  startChar: z.number().int().min(0).optional(),
  endChar: z.number().int().min(1).optional(),
})

export const sectionHeadingBlockSchema = blockBaseSchema.extend({
  kind: z.literal('section-heading'),
  payload: z.object({
    badge: z.string().trim().min(1).optional(),
    title: z.string().trim().min(1),
    subtitle: z.string().trim().min(1).optional(),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    audioCue: ebookAudioCueSchema.optional(),
  }),
})

export const TRANSLATION_PLACEMENTS = ['beside', 'below'] as const
export type EbookTranslationPlacement = (typeof TRANSLATION_PLACEMENTS)[number]

export const BLANK_LABEL_PLACEMENTS = ['blank', 'sentence', 'target'] as const
export type BlankLabelPlacement = (typeof BLANK_LABEL_PLACEMENTS)[number]

export const EXERCISE_PROMPT_PLACEMENTS = ['above', 'inline'] as const
export type ExercisePromptPlacement = (typeof EXERCISE_PROMPT_PLACEMENTS)[number]

export const LINE_BUBBLES = ['speech', 'thought'] as const
export type EbookLineBubble = (typeof LINE_BUBBLES)[number]

export const EXERCISE_GROUP_MEDIA_PLACEMENTS = ['left', 'above'] as const
export type ExerciseGroupMediaPlacement = (typeof EXERCISE_GROUP_MEDIA_PLACEMENTS)[number]

export const BLOCK_FRAME_STYLES = ['dotted'] as const
export type EbookBlockFrameStyle = (typeof BLOCK_FRAME_STYLES)[number]

export const DIAGRAM_LABEL_STYLES = ['plain'] as const
export type EbookDiagramLabelStyle = (typeof DIAGRAM_LABEL_STYLES)[number]

/** Where the translation of a diagram label is printed; a diagram that prints none leaves it out. */
export const DIAGRAM_LABEL_TRANSLATIONS = ['below'] as const
export type EbookDiagramLabelTranslation = (typeof DIAGRAM_LABEL_TRANSLATIONS)[number]

/** Side of the picture when it is printed next to the block that follows it. */
export const PICTURE_SIDES = ['left', 'right'] as const
export type EbookPictureSide = (typeof PICTURE_SIDES)[number]

const widthPercentSchema = z.number().int().min(20).max(100).optional()

function refineBubblesFirst(lines: ReadonlyArray<{ bubble?: EbookLineBubble }>, ctx: z.RefinementCtx): void {
  let sentenceSeen = false
  lines.forEach((line, idx) => {
    if (line.bubble === undefined) sentenceSeen = true
    else if (sentenceSeen) {
      ctx.addIssue({ code: 'custom', path: ['lines', idx, 'bubble'], message: 'picture bubbles are read before the sentence, so bubble lines come first' })
    }
  })
}

export const pageNoteBlockSchema = blockBaseSchema.extend({
  kind: z.literal('page-note'),
  payload: z.object({
    tone: z.enum(['info', 'tip', 'culture', 'pronunciation', 'warning']).default('info'),
    title: z.string().trim().min(1).optional(),
    /** Printed name of the box, for a kit that draws one. */
    label: z.string().trim().min(1).max(40).optional(),
    body: z.string().optional(),
    continuation: z.boolean().optional(),
    translationPlacement: z.enum(TRANSLATION_PLACEMENTS).optional(),
    marker: z
      .string()
      .trim()
      .min(1)
      .refine((marker) => Array.from(marker).length <= 4, 'marker is 1 to 4 characters')
      .optional(),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  }),
})

export const dividerBlockSchema = blockBaseSchema.extend({
  kind: z.literal('divider'),
  payload: z.object({
    style: z.enum(['solid', 'dashed', 'ornament']).default('solid'),
  }),
})

export const vocabGridBlockSchema = blockBaseSchema.extend({
  kind: z.literal('vocab-grid'),
  payload: z
    .object({
      title: z.string().trim().min(1).optional(),
      columns: z.number().int().min(1).max(5).optional(),
      entries: z.array(vocabEntrySchema).min(1),
    })
    .superRefine((payload, ctx) => {
      const columns = payload.columns ?? 2
      payload.entries.forEach((entry, idx) => {
        if (entry.colSpan !== undefined && entry.colSpan > columns) {
          ctx.addIssue({ code: 'custom', path: ['entries', idx, 'colSpan'], message: `colSpan ${String(entry.colSpan)} exceeds the ${String(columns)} columns of the vocab-grid` })
        }
      })
    }),
})

export const vocabStripBlockSchema = blockBaseSchema.extend({
  kind: z.literal('vocab-strip'),
  payload: z.object({
    title: z.string().trim().min(1).optional(),
    entries: z.array(vocabEntrySchema).min(1),
  }),
})

export const glossaryBoxBlockSchema = blockBaseSchema.extend({
  kind: z.literal('glossary-box'),
  payload: z.object({
    title: z.string().trim().min(1).optional(),
    entries: z.array(vocabEntrySchema).min(1),
  }),
})

export const dialogueLineSchema = z
  .object({
    lineId: scopedIdSchema,
    speakerId: scopedIdSchema,
    text: z.string().trim().min(1),
    audioCue: ebookAudioCueSchema.optional(),
    highlightedTerms: z.array(highlightedTermSchema).optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    groupStart: z.boolean().optional(),
    bubble: z.enum(LINE_BUBBLES).optional(),
  })
  .superRefine((line, ctx) => {
    if (line.alt !== undefined && line.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the line picture, so it needs assetId' })
    }
  })

export const dialogueBlockSchema = blockBaseSchema.extend({
  kind: z.literal('dialogue'),
  payload: z.object({
    title: z.string().trim().min(1).optional(),
    audioCue: ebookAudioCueSchema.optional(),
    revealAfterCheck: z.never().optional(),
    speakers: z
      .array(
        z.object({
          speakerId: scopedIdSchema,
          name: z.string().trim().min(1),
          avatarAssetId: mediaAssetIdSchema.optional(),
        }),
      )
      .min(1),
    lines: z.array(dialogueLineSchema).min(1),
  }),
})

export const readingPassageParagraphSchema = z.object({
  lineId: scopedIdSchema,
  speaker: z.string().trim().min(1).optional(),
  avatarAssetId: mediaAssetIdSchema.optional(),
  /** What the picture shows, when it is not the portrait of the speaker. */
  avatarAlt: z.string().trim().min(1).optional(),
  text: z.string().trim().min(1),
  audioCue: ebookAudioCueSchema.optional(),
  highlightedTerms: z.array(highlightedTermSchema).optional(),
  marker: z
    .string()
    .trim()
    .min(1)
    .refine((marker) => Array.from(marker).length <= 3, 'marker is 1 to 3 characters')
    .optional(),
})

export const readingPassageBlockSchema = blockBaseSchema.extend({
  kind: z.literal('reading-passage'),
  payload: z
    .object({
      title: z.string().trim().min(1).optional(),
      audioCue: ebookAudioCueSchema.optional(),
      columns: z.union([z.literal(2), z.literal(3)]).optional(),
      paragraphs: z.array(readingPassageParagraphSchema).min(1),
    })
    .superRefine((payload, ctx) => {
      const seenMarkers = new Set<string>()
      payload.paragraphs.forEach((para, idx) => {
        if (para.marker === undefined) return
        if (seenMarkers.has(para.marker)) {
          ctx.addIssue({ code: 'custom', path: ['paragraphs', idx, 'marker'], message: `duplicate paragraph marker "${para.marker}"` })
        }
        seenMarkers.add(para.marker)
      })
    }),
})

export const grammarBoxBlockSchema = blockBaseSchema.extend({
  kind: z.literal('grammar-box'),
  payload: z.object({
    title: z.string().trim().min(1),
    pattern: z.string().trim().min(1),
    explanation: z.string().optional(),
    /** The cue-table right after this box when the book prints it between the explanation and the examples. */
    tableBlockId: scopedIdSchema.optional(),
    /** The page ends after the explanation; the next page repeats the examples in an example-box. */
    examplesOnNextPage: z.literal(true).optional(),
    examples: z
      .array(
        z.object({
          lineId: scopedIdSchema,
          speaker: z.string().trim().min(1).optional(),
          text: z.string().trim().min(1),
          audioCue: ebookAudioCueSchema.optional(),
          /** The book leaves a gap before this line. */
          groupStart: z.literal(true).optional(),
        }),
      )
      .min(1),
  }),
})

export const EXAMPLE_BOX_VARIANTS = ['default', 'bogi', 'ordering', 'spiral-outline'] as const
export type EbookExampleBoxVariant = (typeof EXAMPLE_BOX_VARIANTS)[number]

function checkExampleColumns(
  payload: { columns?: number; lines: ReadonlyArray<{ role?: string; column?: number }> },
  ctx: z.RefinementCtx,
): void {
  if (!payload.lines.some((line) => line.column !== undefined)) return
  if (payload.columns === undefined) {
    ctx.addIssue({ code: 'custom', path: ['columns'], message: 'lines[].column needs columns on the example-box' })
    return
  }
  for (const [idx, line] of payload.lines.entries()) {
    if (line.role === 'caption') continue
    const path = ['lines', idx, 'column']
    if (line.column === undefined) {
      ctx.addIssue({ code: 'custom', path, message: 'column must be declared on every line once one line declares it' })
    } else if (line.column > payload.columns) {
      ctx.addIssue({ code: 'custom', path, message: `column ${String(line.column)} exceeds columns ${String(payload.columns)}` })
    }
  }
}

export const exampleBoxBlockSchema = blockBaseSchema.extend({
  kind: z.literal('example-box'),
  payload: z.object({
    label: z.string().trim().min(1).optional(),
    variant: z.enum(EXAMPLE_BOX_VARIANTS).optional(),
    columns: z.union([z.literal(2), z.literal(3)]).optional(),
    translationPlacement: z.enum(TRANSLATION_PLACEMENTS).optional(),
    widthPercent: widthPercentSchema,
    /** Width of the picture column of lines with a picture, in percent of the block. */
    mediaWidthPercent: widthPercentSchema,
    frameStyle: z.enum(BLOCK_FRAME_STYLES).optional(),
    lines: z
      .array(
        z
          .object({
            lineId: scopedIdSchema,
            speaker: z.string().trim().min(1).optional(),
            text: z.string().trim().min(1),
            audioCue: ebookAudioCueSchema.optional(),
            role: z.enum(['callout', 'caption']).optional(),
            assetId: mediaAssetIdSchema.optional(),
            alt: z.string().trim().min(1).optional(),
            groupStart: z.boolean().optional(),
            bullet: z.boolean().optional(),
            column: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
          })
          .superRefine((line, ctx) => {
            if (line.alt !== undefined && line.assetId === undefined) {
              ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the line picture, so it needs assetId' })
            }
          }),
      )
      .min(1),
  }).superRefine(checkExampleColumns),
})

export const cueTableCellLineSchema = z
  .object({
    lineId: scopedIdSchema,
    speaker: z.string().trim().min(1).max(12).optional(),
    groupStart: z.boolean().optional(),
    text: z.string(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
  })
  .superRefine((line, ctx) => {
    if (line.alt !== undefined && line.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the cell line picture, so it needs assetId' })
    }
  })

export const cueTableRichCellSchema = z
  .object({
    text: z.string(),
    cellId: scopedIdSchema.refine((id) => !id.includes(':'), 'cellId cannot use ":"').optional(),
    lines: z.array(cueTableCellLineSchema).min(1).optional(),
    audioCue: ebookAudioCueSchema.optional(),
    vocabId: scopedIdSchema.optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    tone: z.string().trim().min(1).optional(),
    rowSpan: z.number().int().min(1).optional(),
    colSpan: z.number().int().min(1).optional(),
  })
  .superRefine((cell, ctx) => {
    if (cell.alt !== undefined && cell.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the cell picture, so it needs assetId' })
    }
  })

export const cueTableCellSchema = z.union([z.string(), cueTableRichCellSchema])
export type EbookCueTableCell = z.infer<typeof cueTableCellSchema>

export function cueTableCellText(cell: EbookCueTableCell): string {
  return typeof cell === 'string' ? cell : cell.text
}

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

function refineCueTableSubGroups(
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

function refineTableGroups(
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

export const CUE_TABLE_LAYOUTS = ['default', 'two-col', 'vocab-columns'] as const
export type EbookCueTableLayout = (typeof CUE_TABLE_LAYOUTS)[number]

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

  payload.rows.forEach((row, rowIdx) => {
    row.cells.forEach((cell, cellIdx) => checkCellId(cell, ['rows', rowIdx, 'cells', cellIdx]))
  })
  refineCellSpans(payload.rows, numCols, ctx)
}

interface SpannedCell {
  rowSpan?: number
  colSpan?: number
}

const spanOf = (cell: unknown): Required<SpannedCell> => {
  const spans = typeof cell === 'object' && cell !== null ? (cell as SpannedCell) : {}
  return { rowSpan: spans.rowSpan ?? 1, colSpan: spans.colSpan ?? 1 }
}

/** Column in which every cell starts once the merged cells before it are counted. */
export function tableCellColumns(rows: ReadonlyArray<{ cells: readonly unknown[] }>): number[][] {
  const openUntil: number[] = []
  return rows.map((row, rowIdx) => {
    let col = 0
    return row.cells.map((cell) => {
      while ((openUntil[col] ?? 0) > rowIdx) col += 1
      const start = col
      const { rowSpan, colSpan } = spanOf(cell)
      for (; col < start + colSpan; col += 1) openUntil[col] = rowIdx + rowSpan
      return start
    })
  })
}

/** Merged cells must cover the table exactly; a table without merged cells is not checked. */
function refineCellSpans(
  rows: ReadonlyArray<{ group?: string; subGroup?: string; cells: ReadonlyArray<string | SpannedCell> }>,
  numCols: number,
  ctx: z.RefinementCtx,
): void {
  let hasExplicitSpans = false
  let hasRowGroups = false
  rows.forEach((row) => {
    if (row.group !== undefined || row.subGroup !== undefined) hasRowGroups = true
    row.cells.forEach((cell) => {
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

  const numRows = rows.length
  const occupied: boolean[][] = Array.from({ length: numRows }, () => Array.from({ length: numCols }, () => false))

  rows.forEach((row, rowIdx) => {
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

/** How wide the columns of the printed table are next to each other, one number per column. */
const columnWeightsSchema = z.array(z.number().positive().max(1000)).min(1).optional()

function refineColumnWeights(payload: { headers: readonly string[]; columnWeights?: readonly number[] }, ctx: z.RefinementCtx): void {
  if (payload.columnWeights === undefined || payload.columnWeights.length === payload.headers.length) return
  ctx.addIssue({ code: 'custom', path: ['columnWeights'], message: `columnWeights needs one number for each of the ${String(payload.headers.length)} table columns` })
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
      headers: z.array(z.string().trim()).min(1),
      headerCells: z.array(cueTableCellSchema).min(1).optional(),
      headerHidden: z.boolean().optional(),
      rowHeader: z.boolean().optional(),
      headerColumns: z.number().int().min(0).optional(),
      columnWeights: columnWeightsSchema,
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
      refineColumnWeights(payload, ctx)
      refineTableGroups(payload, ctx, () => true)
      refineCueTableSubGroups(payload, ctx)
      refineCueTableSpans(payload, ctx)
    }),
})

export const hangeulStrokeRowSchema = z.object({
  rowId: scopedIdSchema.optional(),
  glyph: z.string().trim().min(1),
  name: z.string().trim().min(1).optional(),
  romanization: z.string().trim().min(1).optional(),
  strokes: z.array(z.string().trim().min(1)).optional(),
  practiceCount: z.number().int().min(0).max(12).optional(),
  audioCue: ebookAudioCueSchema.optional(),
})

export const hangeulStrokeTableBlockSchema = blockBaseSchema.extend({
  kind: z.literal('hangeul-stroke-table'),
  payload: z.object({
    caption: z.string().trim().min(1).optional(),
    rows: z.array(hangeulStrokeRowSchema).min(1),
  }),
})

export const EXERCISE_FILL_BLANK_SIZES = ['xs', 's', 'm', 'l', 'line', 'rest'] as const
export type ExerciseFillBlankSize = (typeof EXERCISE_FILL_BLANK_SIZES)[number]

export const exerciseFillSegmentSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('text'),
    text: z.string(),
  }),
  z.object({
    kind: z.literal('blank'),
    blankId: scopedIdSchema,
    acceptedAnswers: z.array(z.string().trim().min(1)).min(1).optional(),
    open: z.boolean().optional(),
    sampleAnswer: z.string().trim().min(1).optional(),
    hint: z.string().trim().min(1).optional(),
    label: z.string().trim().min(1).optional(),
    labelPlacement: z.enum(BLANK_LABEL_PLACEMENTS).optional(),
    given: z.boolean().optional(),
    size: z.enum(EXERCISE_FILL_BLANK_SIZES).optional(),
  }),
  z.object({
    kind: z.literal('choice'),
    choiceId: scopedIdSchema.refine((id) => !id.includes(':'), 'choiceId cannot use ":"'),
    options: z.array(z.object({ optionId: scopedIdSchema, label: z.string().trim().min(1) })).min(2),
    correctOptionId: scopedIdSchema,
    hint: z.string().trim().min(1).optional(),
    label: z.string().trim().min(1).optional(),
    labelPlacement: z.enum(BLANK_LABEL_PLACEMENTS).optional(),
    given: z.boolean().optional(),
  }),
])

export type ExerciseFillSegment = z.infer<typeof exerciseFillSegmentSchema>

export const exerciseFillLineSchema = z.object({
  lineId: scopedIdSchema,
  speaker: z.string().trim().min(1).optional(),
  bubble: z.enum(LINE_BUBBLES).optional(),
  segments: z.array(exerciseFillSegmentSchema).min(1),
})

export type ExerciseFillLine = z.infer<typeof exerciseFillLineSchema>

export function exerciseFillItemSegments(item: {
  segments?: readonly ExerciseFillSegment[]
  lines?: ReadonlyArray<{ segments: readonly ExerciseFillSegment[] }>
}): readonly ExerciseFillSegment[] {
  if (item.lines !== undefined) return item.lines.flatMap((line) => line.segments)
  return item.segments ?? []
}

export function isExerciseFillAllGivenItem(item: {
  isContext?: boolean
  segments?: readonly ExerciseFillSegment[]
  lines?: ReadonlyArray<{ segments: readonly ExerciseFillSegment[] }>
}): boolean {
  if (item.isContext === true) return false
  if (item.segments === undefined && item.lines === undefined) return false
  const answerSegs = exerciseFillItemSegments(item).filter((seg) => seg.kind !== 'text')
  return answerSegs.length > 0 && answerSegs.every((seg) => seg.given === true)
}

export function exerciseFillSegmentAnswerId(segment: ExerciseFillSegment): string | null {
  if (segment.kind === 'blank') return segment.blankId
  if (segment.kind === 'choice') return segment.choiceId
  return null
}

const exerciseItemGroupFields = {
  groupId: scopedIdSchema,
  prompt: z.string().trim().min(1).optional(),
  assetId: mediaAssetIdSchema.optional(),
  alt: z.string().trim().min(1).optional(),
}

function exerciseItemGroupSchema<T extends z.ZodType<{ itemId: string }>>(item: T) {
  return z.object({ ...exerciseItemGroupFields, items: z.array(item).min(1) })
}

function exerciseFillItemGroupSchema<T extends z.ZodType<{ itemId: string }>>(item: T) {
  return z.object({
    ...exerciseItemGroupFields,
    materialBlockIds: z.array(scopedIdSchema).min(1).max(6).optional(),
    numberHidden: z.boolean().optional(),
    mediaPlacement: z.enum(EXERCISE_GROUP_MEDIA_PLACEMENTS).optional(),
    mediaWidthPercent: widthPercentSchema,
    items: z.array(item).min(1),
  })
}

export interface ExerciseItemGroup {
  groupId: string
  itemIds: readonly string[]
  prompt?: string
  assetId?: string
  alt?: string
  materialBlockIds?: readonly string[]
  numberHidden?: boolean
  mediaPlacement?: ExerciseGroupMediaPlacement
  mediaWidthPercent?: number
}

interface GroupedPayload<T> {
  items?: readonly T[]
  groups?: ReadonlyArray<{
    groupId: string
    prompt?: string
    assetId?: string
    alt?: string
    materialBlockIds?: readonly string[]
    numberHidden?: boolean
    mediaPlacement?: ExerciseGroupMediaPlacement
    mediaWidthPercent?: number
    items: readonly T[]
  }>
}

type GroupedItem<P> = P extends { items?: ReadonlyArray<infer T> } ? T : never

export function exerciseBlockItems<P extends GroupedPayload<unknown>>(payload: P): ReadonlyArray<GroupedItem<P>> {
  const items: readonly unknown[] = payload.items ?? (payload.groups ?? []).flatMap((group) => group.items)
  return items as ReadonlyArray<GroupedItem<P>>
}

export function exerciseBlockGroups<T extends { itemId: string }>(payload: GroupedPayload<T>): ExerciseItemGroup[] | undefined {
  return payload.groups?.map((group) => ({
    groupId: group.groupId,
    itemIds: group.items.map((item) => item.itemId),
    ...(group.prompt === undefined ? {} : { prompt: group.prompt }),
    ...(group.assetId === undefined ? {} : { assetId: group.assetId }),
    ...(group.alt === undefined ? {} : { alt: group.alt }),
    ...(group.materialBlockIds === undefined ? {} : { materialBlockIds: group.materialBlockIds }),
    ...(group.numberHidden === undefined ? {} : { numberHidden: group.numberHidden }),
    ...(group.mediaPlacement === undefined ? {} : { mediaPlacement: group.mediaPlacement }),
    ...(group.mediaWidthPercent === undefined ? {} : { mediaWidthPercent: group.mediaWidthPercent }),
  }))
}

export function exerciseBlockItemPaths(payload: GroupedPayload<unknown>): Array<Array<string | number>> {
  if (payload.groups === undefined) return (payload.items ?? []).map((_item, idx) => ['payload', 'items', idx])
  return payload.groups.flatMap((group, groupIdx) => group.items.map((_item, idx) => ['payload', 'groups', groupIdx, 'items', idx]))
}

export function formatEbookPath(parts: ReadonlyArray<string | number>): string {
  return parts.map((part, idx) => (typeof part === 'number' ? `[${String(part)}]` : idx === 0 ? part : `.${part}`)).join('')
}

export function refineExerciseItemGroups(
  block: { blockId: string; payload: GroupedPayload<{ itemId: string; isContext?: boolean }> },
  ctx: z.RefinementCtx,
): void {
  const groups = block.payload.groups
  if (groups === undefined) {
    if (block.payload.items === undefined) {
      ctx.addIssue({ code: 'custom', path: ['payload', 'items'], message: 'items or groups is required' })
    }
    return
  }
  if (block.payload.items !== undefined) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'items'], message: 'a block with groups keeps its items inside groups, not in items' })
  }
  if (groups.length < 2) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'groups'], message: 'groups needs at least two groups' })
  }
  if (block.blockId.includes(':')) {
    ctx.addIssue({ code: 'custom', path: ['blockId'], message: 'a block with groups cannot use ":" in blockId' })
  }
  const seenGroupIds = new Set<string>()
  groups.forEach((group, groupIdx) => {
    if (group.groupId.includes(':')) {
      ctx.addIssue({ code: 'custom', path: ['payload', 'groups', groupIdx, 'groupId'], message: 'groupId cannot use ":"' })
    }
    if (seenGroupIds.has(group.groupId)) {
      ctx.addIssue({ code: 'custom', path: ['payload', 'groups', groupIdx, 'groupId'], message: `duplicate groupId "${group.groupId}"` })
    }
    seenGroupIds.add(group.groupId)
    if (group.prompt === undefined && group.assetId === undefined && (group.materialBlockIds === undefined || group.materialBlockIds.length === 0)) {
      ctx.addIssue({ code: 'custom', path: ['payload', 'groups', groupIdx], message: 'a group needs a prompt, a picture, or materialBlockIds' })
    }
    if (group.alt !== undefined && group.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['payload', 'groups', groupIdx, 'alt'], message: 'alt describes the group picture, so it needs assetId' })
    }
    for (const field of ['mediaPlacement', 'mediaWidthPercent'] as const) {
      if (group[field] !== undefined && group.assetId === undefined) {
        ctx.addIssue({ code: 'custom', path: ['payload', 'groups', groupIdx, field], message: `${field} places the group picture, so it needs assetId` })
      }
    }
    if (group.items.every((item) => isExerciseFillContextItem(item))) {
      ctx.addIssue({ code: 'custom', path: ['payload', 'groups', groupIdx, 'items'], message: 'a group needs at least one item to answer' })
    }
  })
}

interface ExerciseFillContextCandidate {
  itemId: string
  acceptedAnswers?: readonly string[]
  segments?: readonly ExerciseFillSegment[]
  lines?: ReadonlyArray<{ segments: readonly ExerciseFillSegment[] }>
}

function refineExerciseFillContextItem(item: ExerciseFillContextCandidate, ctx: z.RefinementCtx): void {
  if (item.segments === undefined && item.lines === undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['segments'],
      message: `Context exercise-fill item "${item.itemId}" requires text-only segments`,
    })
  } else {
    const segs = exerciseFillItemSegments(item)
    const targetPath = item.lines !== undefined ? ['lines'] : ['segments']
    if (segs.some((segment) => segment.kind !== 'text')) {
      ctx.addIssue({
        code: 'custom',
        path: targetPath,
        message: `Context exercise-fill item "${item.itemId}" must not contain blank or choice segments`,
      })
    }
    const hasText = segs.some((segment) => segment.kind === 'text' && segment.text.trim().length > 0)
    if (!hasText) {
      ctx.addIssue({
        code: 'custom',
        path: targetPath,
        message: `Context exercise-fill item "${item.itemId}" requires at least one non-empty text segment`,
      })
    }
  }
  if (item.acceptedAnswers !== undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['acceptedAnswers'],
      message: `Context exercise-fill item "${item.itemId}" must not define acceptedAnswers`,
    })
  }
}

export function isExerciseFillContextItem(item: { isContext?: boolean }): boolean {
  return item.isContext === true
}

export function isOpenFillBlank(segment: ExerciseFillSegment): boolean {
  return segment.kind === 'blank' && segment.open === true
}

function inlineNodesHaveUnderline(nodes: readonly InlineNode[]): boolean {
  for (const node of nodes) {
    if (node.kind === 'underline') return true
    if ('children' in node && inlineNodesHaveUnderline(node.children)) return true
  }
  return false
}

function refineTargetLabelPlacements(
  segments: readonly ExerciseFillSegment[],
  basePath: Array<string | number>,
  ctx: z.RefinementCtx,
): void {
  segments.forEach((segment, segIdx) => {
    if (segment.kind === 'text' || segment.labelPlacement !== 'target') return
    if (segment.label === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: [...basePath, segIdx, 'label'],
        message: 'labelPlacement "target" requires a label on the blank or choice segment',
      })
    }
    const prev = segIdx > 0 ? segments[segIdx - 1] : undefined
    if (prev === undefined || prev.kind !== 'text' || !inlineNodesHaveUnderline(parseInlineNodes(prev.text))) {
      ctx.addIssue({
        code: 'custom',
        path: [...basePath, segIdx, 'labelPlacement'],
        message: 'labelPlacement "target" requires the immediately preceding text segment to contain an underlined __...__ span',
      })
    }
  })
}

function refineFillBlankSegment(
  segment: Extract<ExerciseFillSegment, { kind: 'blank' }>,
  path: Array<string | number>,
  ctx: z.RefinementCtx,
): void {
  if (segment.given === true && segment.open === true) {
    ctx.addIssue({ code: 'custom', path: [...path, 'given'], message: 'a given blank cannot be open' })
  }
  if (segment.open === true) {
    if (segment.acceptedAnswers !== undefined) {
      ctx.addIssue({ code: 'custom', path: [...path, 'acceptedAnswers'], message: 'an open blank is not graded, so it has no acceptedAnswers' })
    }
    return
  }
  if (segment.acceptedAnswers === undefined) {
    ctx.addIssue({ code: 'custom', path: [...path, 'acceptedAnswers'], message: 'a blank needs acceptedAnswers unless it is open' })
  }
  if (segment.sampleAnswer !== undefined) {
    ctx.addIssue({ code: 'custom', path: [...path, 'sampleAnswer'], message: 'sampleAnswer belongs to an open blank' })
  }
}

export const exerciseFillItemSchema = z
  .object({
    itemId: scopedIdSchema,
    isContext: z.boolean().optional(),
    sourceLabel: z.string().trim().min(1).max(8).optional(),
    prompt: z.string().trim().min(1).optional(),
    promptBefore: z.string().optional(),
    promptAfter: z.string().optional(),
    acceptedAnswers: z.array(z.string().trim().min(1)).min(1).optional(),
    segments: z.array(exerciseFillSegmentSchema).min(1).optional(),
    lines: z.array(exerciseFillLineSchema).min(1).optional(),
    speaker: z.string().trim().min(1).optional(),
    caseSensitive: z.boolean().optional(),
    ignorePunctuation: z.boolean().optional(),
    ignoreWhitespace: z.boolean().optional(),
    hint: z.string().trim().min(1).optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    /** Names the book prints on the picture of this item, from left to right. */
    pictureNames: z.array(z.string().trim().min(1)).min(1).max(4).optional(),
    flagCode: flagCodeSchema.optional(),
    audioCue: ebookAudioCueSchema.optional(),
  })
  .superRefine((item, ctx) => {
    if (item.alt !== undefined && item.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
    }
    if (item.pictureNames !== undefined && item.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['pictureNames'], message: 'pictureNames are printed on the item picture, so they need assetId' })
    }
    if (item.lines !== undefined && item.segments !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['lines'], message: 'an exercise-fill item cannot define both lines and segments' })
      return
    }
    refineBubblesFirst(item.lines ?? [], ctx)
    if (item.isContext === true) {
      refineExerciseFillContextItem(item, ctx)
      return
    }
    if (item.segments !== undefined || item.lines !== undefined) {
      const segEntries: Array<{ segment: ExerciseFillSegment; path: Array<string | number> }> =
        item.lines !== undefined
          ? item.lines.flatMap((line, lineIdx) =>
              line.segments.map((segment, segIdx) => ({ segment, path: ['lines', lineIdx, 'segments', segIdx] })),
            )
          : (item.segments ?? []).map((segment, segIdx) => ({ segment, path: ['segments', segIdx] }))
      const answerIds = segEntries.flatMap(({ segment }) => {
        const id = exerciseFillSegmentAnswerId(segment)
        return id === null ? [] : [id]
      })
      if (answerIds.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: [item.lines !== undefined ? 'lines' : 'segments'],
          message: 'segments must include at least one blank or choice segment',
        })
      }
      const seenAnswerIds = new Set<string>()
      for (const answerId of answerIds) {
        if (seenAnswerIds.has(answerId)) {
          ctx.addIssue({
            code: 'custom',
            path: [item.lines !== undefined ? 'lines' : 'segments'],
            message: `Duplicate blankId or choiceId "${answerId}" within item "${item.itemId}"`,
          })
        }
        seenAnswerIds.add(answerId)
      }
      if (item.lines !== undefined) {
        item.lines.forEach((line, lineIdx) => refineTargetLabelPlacements(line.segments, ['lines', lineIdx, 'segments'], ctx))
      } else if (item.segments !== undefined) {
        refineTargetLabelPlacements(item.segments, ['segments'], ctx)
      }
      for (const { segment, path } of segEntries) {
        if (segment.kind === 'blank') refineFillBlankSegment(segment, path, ctx)
        if (segment.kind !== 'choice') continue
        const optionIds = segment.options.map((opt) => opt.optionId)
        if (new Set(optionIds).size !== optionIds.length) {
          ctx.addIssue({ code: 'custom', path: [...path, 'options'], message: 'choice segment options must have unique optionIds' })
        }
        if (!optionIds.includes(segment.correctOptionId)) {
          ctx.addIssue({
            code: 'custom',
            path: [...path, 'correctOptionId'],
            message: `correctOptionId "${segment.correctOptionId}" does not exist in the choice segment options`,
          })
        }
      }
      return
    }

    if (item.promptBefore === undefined && item.assetId === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['promptBefore'],
        message: 'Single-blank exercise-fill item needs promptBefore or assetId (a picture prompt) when segments is omitted',
      })
    }
    if (item.acceptedAnswers === undefined || item.acceptedAnswers.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['acceptedAnswers'],
        message: 'Single-blank exercise-fill item requires acceptedAnswers when segments is omitted',
      })
    }
  })

export function hasNonGivenFillTarget(items: ReadonlyArray<z.infer<typeof exerciseFillItemSchema>>): boolean {
  for (const item of items) {
    if (item.isContext === true) continue
    if (item.segments === undefined && item.lines === undefined) return true
    if (exerciseFillItemSegments(item).some((seg) => seg.kind !== 'text' && seg.given !== true)) return true
  }
  return false
}

export function hasGivenFillTarget(items: ReadonlyArray<z.infer<typeof exerciseFillItemSchema>>): boolean {
  for (const item of items) {
    if (item.isContext === true) continue
    if (item.segments !== undefined || item.lines !== undefined) {
      if (exerciseFillItemSegments(item).some((seg) => seg.kind !== 'text' && seg.given === true)) return true
    }
  }
  return false
}

export const exerciseFillBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-fill'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    promptPlacement: z.enum(EXERCISE_PROMPT_PLACEMENTS).optional(),
    itemNumbers: z.literal('none').optional(),
    audioCue: ebookAudioCueSchema.optional(),
    layout: z.enum(['sentences', 'dialogue']).optional(),
    columns: z.union([z.literal(2), z.literal(3)]).optional(),
    surface: z.string().trim().min(1).optional(),
    mediaSize: z.literal('large').optional(),
    mediaPlacement: z.literal('above').optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    wordBank: z.array(z.string().trim().min(1)).optional(),
    items: z.array(exerciseFillItemSchema).min(1).optional(),
    groups: z.array(exerciseFillItemGroupSchema(exerciseFillItemSchema)).optional(),
  }),
}).superRefine((block, ctx) => {
  refineExerciseItemGroups(block, ctx)
  if (block.payload.groups !== undefined && block.payload.layout === 'dialogue') {
    ctx.addIssue({ code: 'custom', path: ['payload', 'groups'], message: 'groups cannot be used with the dialogue layout' })
  }
  const items = exerciseBlockItems(block.payload)
  if (items.length > 0 && !hasNonGivenFillTarget(items) && !hasGivenFillTarget(items)) {
    ctx.addIssue({ code: 'custom', path: ['payload'], message: 'exercise-fill block must have at least one non-given item to answer' })
  }
})

export const exerciseChoiceOptionSchema = z.object({
  optionId: scopedIdSchema,
  label: z.string().trim().min(1),
  assetId: mediaAssetIdSchema.optional(),
  assetIds: z.array(mediaAssetIdSchema).min(2).max(4).optional(),
  flagCode: flagCodeSchema.optional(),
  chart: chartPayloadSchema.optional(),
})

export const exerciseChoiceLineSchema = z.object({
  lineId: scopedIdSchema,
  speaker: z.string().trim().min(1).optional(),
  bubble: z.enum(LINE_BUBBLES).optional(),
  text: z.string().trim().min(1),
})

export const exerciseChoiceItemSchema = z
  .object({
    itemId: scopedIdSchema,
    prompt: z.string().trim().min(1).optional(),
    lines: z.array(exerciseChoiceLineSchema).min(1).optional(),
    multiple: z.boolean().optional(),
    ungraded: z.boolean().optional(),
    given: z.boolean().optional(),
    choiceLayout: z.enum(['stack', 'row']).optional(),
    options: z.array(exerciseChoiceOptionSchema).min(2),
    correctOptionIds: z.array(scopedIdSchema).min(1).optional(),
    correction: z.string().trim().min(1).optional(),
    hint: z.string().trim().min(1).optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    flagCode: flagCodeSchema.optional(),
    audioCue: ebookAudioCueSchema.optional(),
    ...exerciseItemSourceFields,
  })
  .superRefine((item, ctx) => {
    if (item.alt !== undefined && item.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
    }
    refineBubblesFirst(item.lines ?? [], ctx)
    const optionSet = new Set(item.options.map((opt) => opt.optionId))
    item.options.forEach((opt, optIdx) => {
      if (opt.chart !== undefined && (opt.assetId !== undefined || opt.assetIds !== undefined || opt.flagCode !== undefined)) {
        ctx.addIssue({ code: 'custom', path: ['options', optIdx, 'chart'], message: 'chart cannot be combined with assetId, assetIds or flagCode' })
      }
      if (opt.assetIds === undefined) return
      if (opt.assetId !== undefined || opt.flagCode !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['options', optIdx, 'assetIds'], message: 'assetIds cannot be combined with assetId or flagCode' })
      }
      if (new Set(opt.assetIds.map((id) => id.toLowerCase())).size !== opt.assetIds.length) {
        ctx.addIssue({ code: 'custom', path: ['options', optIdx, 'assetIds'], message: 'assetIds must not repeat an asset' })
      }
    })
    if (item.given === true && item.ungraded === true) {
      ctx.addIssue({ code: 'custom', path: ['given'], message: 'a given choice item cannot be ungraded' })
    }
    if (item.ungraded === true) {
      if (item.correctOptionIds !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['correctOptionIds'], message: 'an ungraded item has no correctOptionIds' })
      }
      return
    }
    if (item.correctOptionIds === undefined) {
      ctx.addIssue({ code: 'custom', path: ['correctOptionIds'], message: 'correctOptionIds is required unless the item is ungraded' })
      return
    }
    for (const correctId of item.correctOptionIds) {
      if (!optionSet.has(correctId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['correctOptionIds'],
          message: `correctOptionId "${correctId}" does not exist in options`,
        })
      }
    }
    if (!item.multiple && item.correctOptionIds.length !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['correctOptionIds'],
        message: 'Single-choice item must specify exactly 1 correctOptionId',
      })
    }
  })

export const exerciseChoiceBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-choice'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    audioCue: ebookAudioCueSchema.optional(),
    mediaSize: z.literal('large').optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    items: z.array(exerciseChoiceItemSchema).min(1).optional(),
    groups: z.array(exerciseItemGroupSchema(exerciseChoiceItemSchema)).optional(),
  }),
}).superRefine((block, ctx) => {
  refineExerciseItemGroups(block, ctx)
  const items = exerciseBlockItems(block.payload)
  if (items.length > 0 && items.every((item) => item.given === true)) {
    ctx.addIssue({ code: 'custom', path: ['payload'], message: 'exercise-choice block must have at least one non-given item to answer' })
  }
})

export const exerciseMatchBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-match'),
  payload: z
    .object({
      prompt: z.string().trim().min(1).optional(),
      continuedPrompt: z.boolean().optional(),
      audioCue: ebookAudioCueSchema.optional(),
      mediaSize: z.literal('large').optional(),
      materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
      wordBank: z.array(z.string().trim().min(1)).optional(),
      columnHeads: z.tuple([z.string().trim().min(1), z.string().trim().min(1)]).optional(),
      leftItems: z
        .array(
          z
            .object({
              itemId: scopedIdSchema,
              sourceLabel: z.string().trim().min(1).max(8).optional(),
              label: z.string().trim().min(1),
              labelHidden: z.boolean().optional(),
              given: z.boolean().optional(),
              assetId: mediaAssetIdSchema.optional(),
              alt: z.string().trim().min(1).optional(),
              flagCode: flagCodeSchema.optional(),
              audioCue: ebookAudioCueSchema.optional(),
            })
            .superRefine((item, ctx) => {
              if (item.alt !== undefined && item.assetId === undefined) {
                ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
              }
              if (item.labelHidden === true && item.assetId === undefined && item.flagCode === undefined) {
                ctx.addIssue({ code: 'custom', path: ['labelHidden'], message: 'labelHidden requires assetId or flagCode' })
              }
            }),
        )
        .min(2),
      rightOptions: z
        .array(
          z
            .object({
              optionId: scopedIdSchema,
              label: z.string().trim().min(1),
              labelHidden: z.boolean().optional(),
              assetId: mediaAssetIdSchema.optional(),
              alt: z.string().trim().min(1).optional(),
              flagCode: flagCodeSchema.optional(),
            })
            .superRefine((opt, ctx) => {
              if (opt.alt !== undefined && opt.assetId === undefined) {
                ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the option picture, so it needs assetId' })
              }
              if (opt.labelHidden === true && opt.assetId === undefined && opt.flagCode === undefined) {
                ctx.addIssue({ code: 'custom', path: ['labelHidden'], message: 'labelHidden requires assetId or flagCode' })
              }
            }),
        )
        .min(2),
      pairs: z
        .array(
          z.object({
            itemId: scopedIdSchema,
            optionId: scopedIdSchema,
          }),
        )
        .min(2),
      groups: z
        .array(
          z.object({
            itemIds: z.array(scopedIdSchema).min(1),
            optionIds: z.array(scopedIdSchema).min(2),
          }),
        )
        .min(2)
        .optional(),
    })
    .superRefine((payload, ctx) => {
      const leftSet = new Set(payload.leftItems.map((item) => item.itemId))
      const rightSet = new Set(payload.rightOptions.map((opt) => opt.optionId))
      const pairedLeftIds = new Set(payload.pairs.map((pair) => pair.itemId))
      if (payload.leftItems.every((item) => item.given === true)) {
        ctx.addIssue({ code: 'custom', path: ['leftItems'], message: 'exercise-match block must have at least one non-given item to answer' })
      }
      payload.leftItems.forEach((item, idx) => {
        if (item.given === true && !pairedLeftIds.has(item.itemId)) {
          ctx.addIssue({ code: 'custom', path: ['leftItems', idx, 'given'], message: `given leftItem "${item.itemId}" must have a matching pair` })
        }
      })
      for (const pair of payload.pairs) {
        if (!leftSet.has(pair.itemId)) {
          ctx.addIssue({ code: 'custom', path: ['pairs'], message: `pair itemId "${pair.itemId}" not found in leftItems` })
        }
        if (!rightSet.has(pair.optionId)) {
          ctx.addIssue({ code: 'custom', path: ['pairs'], message: `pair optionId "${pair.optionId}" not found in rightOptions` })
        }
      }
      if (payload.groups === undefined) return
      const itemGroup = new Map<string, number>()
      const optionGroup = new Map<string, number>()
      payload.groups.forEach((group, groupIdx) => {
        for (const itemId of group.itemIds) {
          if (!leftSet.has(itemId)) {
            ctx.addIssue({ code: 'custom', path: ['groups', groupIdx, 'itemIds'], message: `group itemId "${itemId}" not found in leftItems` })
          } else if (itemGroup.has(itemId)) {
            ctx.addIssue({ code: 'custom', path: ['groups', groupIdx, 'itemIds'], message: `itemId "${itemId}" belongs to more than one group` })
          } else {
            itemGroup.set(itemId, groupIdx)
          }
        }
        for (const optionId of group.optionIds) {
          if (!rightSet.has(optionId)) {
            ctx.addIssue({ code: 'custom', path: ['groups', groupIdx, 'optionIds'], message: `group optionId "${optionId}" not found in rightOptions` })
          } else if (optionGroup.has(optionId)) {
            ctx.addIssue({ code: 'custom', path: ['groups', groupIdx, 'optionIds'], message: `optionId "${optionId}" belongs to more than one group` })
          } else {
            optionGroup.set(optionId, groupIdx)
          }
        }
      })
      for (const itemId of leftSet) {
        if (!itemGroup.has(itemId)) ctx.addIssue({ code: 'custom', path: ['groups'], message: `itemId "${itemId}" is in no group` })
      }
      for (const optionId of rightSet) {
        if (!optionGroup.has(optionId)) ctx.addIssue({ code: 'custom', path: ['groups'], message: `optionId "${optionId}" is in no group` })
      }
      for (const pair of payload.pairs) {
        const itemIdx = itemGroup.get(pair.itemId)
        const optionIdx = optionGroup.get(pair.optionId)
        if (itemIdx !== undefined && optionIdx !== undefined && itemIdx !== optionIdx) {
          ctx.addIssue({ code: 'custom', path: ['pairs'], message: `pair "${pair.itemId}" → "${pair.optionId}" crosses groups` })
        }
      }
    }),
})

export const exerciseOrderItemSchema = z
  .object({
    itemId: scopedIdSchema,
    prompt: z.string().trim().min(1).optional(),
    tokens: z
      .array(
        z.object({
          optionId: scopedIdSchema,
          text: z.string().trim().min(1),
          assetId: mediaAssetIdSchema.optional(),
        }),
      )
      .min(2),
    correctOrders: z.array(z.array(scopedIdSchema).min(2)).min(1),
    hint: z.string().trim().min(1).optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    audioCue: ebookAudioCueSchema.optional(),
  })
  .superRefine((item, ctx) => {
    if (item.alt !== undefined && item.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
    }
    const tokenIds = new Set(item.tokens.map((t) => t.optionId))
    for (const order of item.correctOrders) {
      if (order.length !== item.tokens.length || new Set(order).size !== item.tokens.length) {
        ctx.addIssue({ code: 'custom', path: ['correctOrders'], message: 'Each correctOrder must include every token optionId exactly once' })
        continue
      }
      for (const id of order) {
        if (!tokenIds.has(id)) {
          ctx.addIssue({ code: 'custom', path: ['correctOrders'], message: `correctOrder references unknown optionId "${id}"` })
        }
      }
    }
  })

export const exerciseOrderBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-order'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    audioCue: ebookAudioCueSchema.optional(),
    mediaSize: z.literal('large').optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    items: z.array(exerciseOrderItemSchema).min(1),
  }),
})

export const TRANSLATION_SOURCE_LANGUAGE_REGEX = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/

export const translationSourceSchema = z
  .object({
    languageCode: z.string().regex(TRANSLATION_SOURCE_LANGUAGE_REGEX, 'languageCode must be a language code such as "vi"'),
  })
  .strict()

function refineExerciseWriteReplay(
  block: {
    blockId: string
    payload: { audioCue?: unknown; surface?: string; replayOf?: { blockId: string }; responseLanguage?: string; items: ReadonlyArray<{ audioCue?: unknown }> }
  },
  ctx: z.RefinementCtx,
): void {
  const { replayOf } = block.payload
  if (block.payload.responseLanguage !== undefined && block.payload.surface === 'translation') {
    ctx.addIssue({ code: 'custom', path: ['payload', 'responseLanguage'], message: 'a translation surface is answered in the source language of the book, so it has no responseLanguage' })
  }
  if (replayOf === undefined) return
  if (block.payload.audioCue !== undefined || block.payload.items.some((item) => item.audioCue !== undefined)) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'replayOf'], message: 'a block with replayOf plays the audio of its target, so it has no audioCue of its own' })
  }
  if (replayOf.blockId === block.blockId) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'replayOf', 'blockId'], message: 'replayOf cannot point at its own block' })
  }
}

export const exerciseWriteBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-write'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    audioCue: ebookAudioCueSchema.optional(),
    mediaSize: z.literal('large').optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    surface: z.enum(['default', 'notebook', 'translation', 'email', 'letter-pad']).optional(),
    /** Ruled lines the book prints for the answer; the writing area opens with this many. */
    lines: z.number().int().min(1).max(20).optional(),
    replayOf: z.object({ blockId: scopedIdSchema }).strict().optional(),
    responseLanguage: z.string().regex(TRANSLATION_SOURCE_LANGUAGE_REGEX, 'responseLanguage must be a language code such as "vi"').optional(),
    items: z
      .array(
        z
          .object({
            itemId: scopedIdSchema,
            prompt: z.string().trim().min(1).optional(),
            minChars: z.number().int().min(1).optional(),
            maxChars: z.number().int().min(1).optional(),
            sampleAnswer: z.string().trim().min(1).optional(),
            displayModelInGrid: z.boolean().optional(),
            exampleGridLabel: z.string().trim().min(1).max(60).optional(),
            exampleGridText: z.string().trim().min(1).max(160).optional(),
            hint: z.string().trim().min(1).optional(),
            assetId: mediaAssetIdSchema.optional(),
            alt: z.string().trim().min(1).optional(),
            audioCue: ebookAudioCueSchema.optional(),
            translationSource: translationSourceSchema.optional(),
            cueChips: z.array(z.string().trim().min(1)).min(1).max(4).optional(),
            /** Ruled lines of this item where the items of a block have different numbers of lines. */
            lines: z.number().int().min(1).max(20).optional(),
            ...exerciseItemSourceFields,
          })
          .superRefine((item, ctx) => {
            if (item.alt !== undefined && item.assetId === undefined) {
              ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
            }
          }),
      )
      .min(1),
  }),
}).superRefine((block, ctx) => {
  refineExerciseWriteReplay(block, ctx)
  const sourced = block.payload.items.filter((item) => item.translationSource !== undefined).length
  if (block.payload.surface === 'translation' && sourced === 0) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'items'], message: 'a translation surface needs an item with translationSource' })
  }
  if (block.payload.surface !== 'translation' && sourced > 0) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'surface'], message: 'translationSource requires surface "translation"' })
  }
  if (sourced > 0 && block.blockId.includes(':')) {
    ctx.addIssue({ code: 'custom', path: ['blockId'], message: 'a block with translationSource items cannot use ":" in blockId' })
  }
  block.payload.items.forEach((item, index) => {
    if (item.translationSource !== undefined && item.itemId.includes(':')) {
      ctx.addIssue({ code: 'custom', path: ['payload', 'items', index, 'itemId'], message: 'an item with translationSource cannot use ":" in itemId' })
    }
    if (item.exampleGridLabel !== undefined && item.exampleGridText === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['payload', 'items', index, 'exampleGridLabel'],
        message: 'exampleGridLabel requires exampleGridText',
      })
    }
    if (item.exampleGridText !== undefined) {
      if (block.payload.surface !== 'notebook') {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'items', index, 'exampleGridText'],
          message: 'exampleGridText requires surface "notebook"',
        })
      }
      if (item.displayModelInGrid === true) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'items', index, 'exampleGridText'],
          message: 'exampleGridText cannot be combined with displayModelInGrid',
        })
      }
      if (countWongojiPackedRows(item.exampleGridText) > 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'items', index, 'exampleGridText'],
          message: 'exampleGridText must fit within 2 wongoji rows (20 cells per row)',
        })
      }
    }
  })
})

const cellSpanFields = {
  rowSpan: z.number().int().min(1).optional(),
  colSpan: z.number().int().min(1).optional(),
  /** How the kit sets the words of the cell, as in the tables without answers. */
  tone: z.string().trim().min(1).optional(),
}

export const exerciseTableCellSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('static'),
    text: z.string(),
    ...cellSpanFields,
  }),
  z.object({
    kind: z.literal('input'),
    itemId: scopedIdSchema,
    /** What the book prints in front of the place to write, such as "(2)". */
    leadText: z.string().trim().min(1).max(40).optional(),
    /** What the book prints after it. */
    tailText: z.string().trim().min(1).max(40).optional(),
    ...cellSpanFields,
    acceptedAnswers: z.array(z.string().trim().min(1)).optional(),
    caseSensitive: z.boolean().optional(),
    ignorePunctuation: z.boolean().optional(),
    ignoreWhitespace: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal('check'),
    itemId: scopedIdSchema.refine((id) => !id.includes(':'), 'a check cell itemId cannot use ":"'),
    exclusiveGroup: z.string().trim().min(1).optional(),
  }),
])

export const EXERCISE_TABLE_CHECKED = 'checked'

export type ExerciseTableCell = z.infer<typeof exerciseTableCellSchema>

export function exerciseTableAnswerCells(
  rows: ReadonlyArray<{ cells: readonly ExerciseTableCell[] }>,
): Array<Exclude<ExerciseTableCell, { kind: 'static' }>> {
  return rows.flatMap((row) => row.cells.flatMap((cell) => (cell.kind === 'static' ? [] : [cell])))
}

export const exerciseTableRowSchema = z.object({
  rowId: scopedIdSchema,
  group: tableRowGroupIdSchema.optional(),
  cells: z.array(exerciseTableCellSchema).min(1),
})

export const exerciseTableBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-table'),
  payload: z
    .object({
      prompt: z.string().trim().min(1).optional(),
      continuedPrompt: z.boolean().optional(),
      audioCue: ebookAudioCueSchema.optional(),
      materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
      columnGroups: z.array(tableColumnGroupSchema).min(1).optional(),
      /** An empty string is a head cell the book leaves empty. */
      headers: z.array(z.string().trim()).min(1),
      /** The book prints no head row; `headers` then only name the columns for screen readers. */
      headerHidden: z.literal(true).optional(),
      columnWeights: columnWeightsSchema,
      rows: z.array(exerciseTableRowSchema).min(1),
    })
    .superRefine((payload, ctx) => {
      refineColumnWeights(payload, ctx)
      refineTableGroups(payload, ctx, (cell) => (cell as ExerciseTableCell).kind === 'static')
      refineCellSpans(payload.rows as ReadonlyArray<{ group?: string; cells: readonly SpannedCell[] }>, payload.headers.length, ctx)
    }),
})

export const speakingDrillModelLineSchema = z.object({
  lineId: scopedIdSchema,
  speaker: z.string().trim().min(1).optional(),
  text: z.string().trim().min(1),
  audioCue: ebookAudioCueSchema.optional(),
})

export const speakingDrillSampleLineSchema = z.object({
  speaker: z.string().trim().min(1).optional(),
  text: z.string().trim().min(1),
})

export const speakingDrillCuePairSchema = z.object({
  itemId: scopedIdSchema,
  chips: z.array(z.string().trim().min(1)).min(1),
  struckChips: z.array(z.string().trim().min(1)).optional(),
  flagCode: flagCodeSchema.optional(),
  assetId: mediaAssetIdSchema.optional(),
  sampleAnswer: z.string().trim().min(1).optional(),
  sampleLines: z.array(speakingDrillSampleLineSchema).min(1).optional(),
})

export const SPEAKING_DRILL_VARIANTS = ['default', 'memo-card', 'cue-table'] as const
export type EbookSpeakingDrillKnownVariant = (typeof SPEAKING_DRILL_VARIANTS)[number]

export const speakingDrillBlockSchema = blockBaseSchema.extend({
  exerciseNumber: exerciseNumberSchema,
  kind: z.literal('speaking-drill'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    audioCue: ebookAudioCueSchema.optional(),
    modelLabel: z.string().trim().min(1).optional(),
    modelLines: z.array(speakingDrillModelLineSchema).min(1),
    modelAssetId: mediaAssetIdSchema.optional(),
    modelAlt: z.string().trim().min(1).optional(),
    cuePairs: z.array(speakingDrillCuePairSchema).optional(),
    /** The cue-table of the page the book prints inside the model, above its lines. */
    modelTableBlockId: scopedIdSchema.optional(),
    /** The cue-table of the page the book prints under the model for the practice. */
    cueTableBlockId: scopedIdSchema.optional(),
    variant: z.string().trim().min(1).optional(),
  }),
})

export const artifactCardFieldSchema = z.object({
  fieldId: scopedIdSchema,
  label: z.string().trim().min(1),
  value: z.string().trim().min(1),
})

export const ARTIFACT_LINE_PLACEMENTS = ['opening', 'closing'] as const
export type ArtifactLinePlacement = (typeof ARTIFACT_LINE_PLACEMENTS)[number]

export const artifactCardLineSchema = z.object({
  lineId: scopedIdSchema,
  text: z.string().trim().min(1),
  placement: z.enum(ARTIFACT_LINE_PLACEMENTS).optional(),
})

export function splitArtifactLines<T extends { placement?: ArtifactLinePlacement }>(lines: readonly T[]): { opening: T[]; closing: T[] } {
  if (!lines.some((line) => line.placement !== undefined)) {
    const last = lines.at(-1)
    return { opening: lines.slice(0, -1), closing: last === undefined ? [] : [last] }
  }
  return {
    opening: lines.filter((line) => line.placement !== 'closing'),
    closing: lines.filter((line) => line.placement === 'closing'),
  }
}

export const ARTIFACT_CARD_VARIANTS = [
  'default',
  'id-card',
  'business-card',
  'blog-post',
  'memo',
  'letter',
  'sms',
  'ticket',
  'notice',
  'profile-form',
  'web-board',
  'qa-post',
  'email',
  'flyer',
  'recipe-card',
  'menu-board',
  'receipt',
  'bank-form',
  'classified-ad',
  'job-posting',
  'diary',
  'movie-card',
  'news-article',
  'headline-clipping',
  'invitation',
  'obituary',
  'bio-card',
  'dictionary-entry',
  'ad-slogan',
  'ad-banner',
  'notice-banner',
  'browser-window',
  'chalkboard-poster',
  'lyrics',
  'survey-form',
] as const
export type EbookArtifactCardKnownVariant = (typeof ARTIFACT_CARD_VARIANTS)[number]

export const artifactCardBlockSchema = blockBaseSchema.extend({
  kind: z.literal('artifact-card'),
  payload: z.object({
    variant: z.string().trim().min(1).default('default'),
    title: z.string().trim().min(1).optional(),
    avatarAssetId: mediaAssetIdSchema.optional(),
    fields: z.array(artifactCardFieldSchema).optional(),
    lines: z.array(artifactCardLineSchema).optional(),
  }),
})

export const illustrationGalleryItemSchema = z.object({
  itemId: scopedIdSchema,
  assetId: mediaAssetIdSchema,
  alt: z.string().trim().min(1),
  caption: z.string().trim().min(1).optional(),
})

export const illustrationGalleryBlockSchema = blockBaseSchema.extend({
  kind: z.literal('illustration-gallery'),
  payload: z.object({
    items: z.array(illustrationGalleryItemSchema).min(1),
    columns: z.union([z.literal(2), z.literal(3)]).optional(),
    widthPercent: widthPercentSchema,
    frameStyle: z.enum(BLOCK_FRAME_STYLES).optional(),
  }),
})

export const illustrationBlockSchema = blockBaseSchema.extend({
  kind: z.literal('illustration'),
  payload: z.object({
    assetId: mediaAssetIdSchema,
    alt: z.string().trim().min(1),
    caption: z.string().trim().min(1).optional(),
    aspectRatio: z.string().trim().min(1).optional(),
    zoomable: z.boolean().optional(),
    widthPercent: widthPercentSchema,
    besideNext: z.enum(PICTURE_SIDES).optional(),
  }),
})

export const labeledDiagramBlockSchema = blockBaseSchema.extend({
  kind: z.literal('labeled-diagram'),
  payload: z.object({
    assetId: mediaAssetIdSchema,
    alt: z.string().trim().min(1),
    caption: z.string().trim().min(1).optional(),
    zoomable: z.boolean().optional(),
    widthPercent: widthPercentSchema,
    labelStyle: z.enum(DIAGRAM_LABEL_STYLES).optional(),
    labelTranslation: z.enum(DIAGRAM_LABEL_TRANSLATIONS).optional(),
    hotspots: z
      .array(
        z.object({
          itemId: scopedIdSchema,
          label: z.string().trim().min(1),
          marker: z.string().trim().min(1).max(4).optional(),
          x: z.number().min(0).max(100),
          y: z.number().min(0).max(100),
          audioCue: ebookAudioCueSchema.optional(),
          vocabId: scopedIdSchema.optional(),
        }),
      )
      .min(1),
  }),
})

export const chartBlockSchema = blockBaseSchema
  .extend({
    kind: z.literal('chart'),
    fallbackText: z.string().trim().min(1),
    payload: chartPayloadSchema,
  })
  .superRefine((block, ctx) => {
    if (block.blockId.includes(':')) ctx.addIssue({ code: 'custom', path: ['blockId'], message: 'a chart cannot use ":" in blockId' })
  })

export const customBlockSchema = blockBaseSchema.extend({
  kind: z.literal('custom'),
  exerciseVersion: z.number().int().min(1).optional(),
  payload: z.object({
    customTypeId: customTypeIdSchema,
    payloadVersion: z.number().int().min(1),
    fallbackText: z.string().trim().min(1),
    data: z.record(z.string(), z.unknown()),
  }),
})

const exerciseSetPartFields = {
  partId: scopedIdSchema,
  /** A look of the book for this part, as `appearance` of a block. */
  appearance: z.string().trim().min(1).optional(),
  prompt: z.string().trim().min(1).optional(),
}

const exerciseSetPartPayloadLimits = {
  prompt: z.never().optional(),
  audioCue: z.never().optional(),
  assetId: z.never().optional(),
}

export const exerciseSetPartSchema = z.discriminatedUnion('kind', [
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-fill'),
    payload: exerciseFillBlockSchema.shape.payload.safeExtend({
      ...exerciseSetPartPayloadLimits,
      items: z.array(exerciseFillItemSchema).min(1),
      groups: z.never().optional(),
    }),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-choice'),
    payload: exerciseChoiceBlockSchema.shape.payload.safeExtend({
      ...exerciseSetPartPayloadLimits,
      items: z.array(exerciseChoiceItemSchema).min(1),
      groups: z.never().optional(),
    }),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-match'),
    payload: exerciseMatchBlockSchema.shape.payload.safeExtend(exerciseSetPartPayloadLimits),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-order'),
    payload: exerciseOrderBlockSchema.shape.payload.safeExtend(exerciseSetPartPayloadLimits),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-write'),
    payload: exerciseWriteBlockSchema.shape.payload.safeExtend({
      ...exerciseSetPartPayloadLimits,
      surface: z.enum(['default', 'notebook', 'email', 'letter-pad']).optional(),
      replayOf: z.never().optional(),
    }),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-table'),
    payload: exerciseTableBlockSchema.shape.payload.safeExtend(exerciseSetPartPayloadLimits),
  }),
])

export type ExerciseSetPart = z.infer<typeof exerciseSetPartSchema>

export function exerciseSetPartAnswerIds(part: ExerciseSetPart): string[] {
  switch (part.kind) {
    case 'exercise-fill':
      return part.payload.items.flatMap((item) => {
        if (isExerciseFillContextItem(item)) return []
        if (item.segments === undefined && item.lines === undefined) return [item.itemId]
        return exerciseFillItemSegments(item).flatMap((segment) => {
          const id = exerciseFillSegmentAnswerId(segment)
          return id === null ? [] : [id]
        })
      })
    case 'exercise-match':
      return part.payload.leftItems.map((item) => item.itemId)
    case 'exercise-table':
      return exerciseTableAnswerCells(part.payload.rows).map((cell) => cell.itemId)
    case 'exercise-choice':
    case 'exercise-order':
    case 'exercise-write':
      return part.payload.items.map((item) => item.itemId)
  }
}

export function exerciseSetPartAnswerableIds(part: ExerciseSetPart): string[] {
  switch (part.kind) {
    case 'exercise-fill':
      return part.payload.items.flatMap((item) => {
        if (isExerciseFillContextItem(item)) return []
        if (item.segments === undefined && item.lines === undefined) return [item.itemId]
        return exerciseFillItemSegments(item).flatMap((segment) => {
          if (segment.kind !== 'text' && segment.given === true) return []
          const id = exerciseFillSegmentAnswerId(segment)
          return id === null ? [] : [id]
        })
      })
    case 'exercise-choice':
      return part.payload.items.filter((item) => item.given !== true).map((item) => item.itemId)
    case 'exercise-match':
      return part.payload.leftItems.filter((item) => item.given !== true).map((item) => item.itemId)
    case 'exercise-table':
      return exerciseTableAnswerCells(part.payload.rows).map((cell) => cell.itemId)
    case 'exercise-order':
    case 'exercise-write':
      return part.payload.items.map((item) => item.itemId)
  }
}

function exerciseSetPartItems(part: ExerciseSetPart): ReadonlyArray<{ itemId: string; audioCue?: unknown; translationSource?: unknown }> {
  if (part.kind === 'exercise-table') return []
  return part.kind === 'exercise-match' ? part.payload.leftItems : part.payload.items
}

function refineExerciseSet(
  block: { blockId: string; payload: { assetId?: string; alt?: string; parts: readonly ExerciseSetPart[] } },
  ctx: z.RefinementCtx,
): void {
  if (block.blockId.includes(':')) {
    ctx.addIssue({ code: 'custom', path: ['blockId'], message: 'an exercise-set cannot use ":" in blockId' })
  }
  if (block.payload.alt !== undefined && block.payload.assetId === undefined) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'alt'], message: 'alt describes the shared picture, so it needs assetId' })
  }
  const seenPartIds = new Set<string>()
  block.payload.parts.forEach((part, partIdx) => {
    const partPath = ['payload', 'parts', partIdx]
    if (part.partId.includes(':')) ctx.addIssue({ code: 'custom', path: [...partPath, 'partId'], message: 'partId cannot use ":"' })
    if (seenPartIds.has(part.partId)) {
      ctx.addIssue({ code: 'custom', path: [...partPath, 'partId'], message: `duplicate partId "${part.partId}"` })
    }
    seenPartIds.add(part.partId)
    exerciseSetPartItems(part).forEach((item, itemIdx) => {
      const itemPath = [...partPath, 'payload', part.kind === 'exercise-match' ? 'leftItems' : 'items', itemIdx]
      if (item.itemId.includes(':')) ctx.addIssue({ code: 'custom', path: [...itemPath, 'itemId'], message: 'an item of an exercise-set cannot use ":"' })
      if (item.audioCue !== undefined) {
        ctx.addIssue({ code: 'custom', path: [...itemPath, 'audioCue'], message: 'only the shared prompt of an exercise-set has audio' })
      }
      if (item.translationSource !== undefined) {
        ctx.addIssue({ code: 'custom', path: [...itemPath, 'translationSource'], message: 'an exercise-set part cannot hold a translation exercise' })
      }
    })
    for (const answerId of exerciseSetPartAnswerIds(part)) {
      if (answerId.includes(':')) ctx.addIssue({ code: 'custom', path: partPath, message: `answer id "${answerId}" of an exercise-set cannot use ":"` })
    }
    if (part.kind === 'exercise-fill' && !hasNonGivenFillTarget(part.payload.items)) {
      ctx.addIssue({ code: 'custom', path: partPath, message: 'exercise-fill part must have at least one non-given item to answer' })
    }
    if (part.kind === 'exercise-choice' && part.payload.items.every((item) => item.given === true)) {
      ctx.addIssue({ code: 'custom', path: partPath, message: 'exercise-choice part must have at least one non-given item to answer' })
    }
    if (part.kind === 'exercise-match' && part.payload.leftItems.every((item) => item.given === true)) {
      ctx.addIssue({ code: 'custom', path: partPath, message: 'exercise-match part must have at least one non-given item to answer' })
    }
    if (part.kind === 'exercise-write') {
      part.payload.items.forEach((item, itemIdx) => {
        const itemPath = [...partPath, 'payload', 'items', itemIdx]
        if (item.exampleGridLabel !== undefined && item.exampleGridText === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: [...itemPath, 'exampleGridLabel'],
            message: 'exampleGridLabel requires exampleGridText',
          })
        }
        if (item.exampleGridText !== undefined) {
          if (part.payload.surface !== 'notebook') {
            ctx.addIssue({
              code: 'custom',
              path: [...itemPath, 'exampleGridText'],
              message: 'exampleGridText requires surface "notebook"',
            })
          }
          if (item.displayModelInGrid === true) {
            ctx.addIssue({
              code: 'custom',
              path: [...itemPath, 'exampleGridText'],
              message: 'exampleGridText cannot be combined with displayModelInGrid',
            })
          }
          if (countWongojiPackedRows(item.exampleGridText) > 2) {
            ctx.addIssue({
              code: 'custom',
              path: [...itemPath, 'exampleGridText'],
              message: 'exampleGridText must fit within 2 wongoji rows (20 cells per row)',
            })
          }
        }
      })
    }
  })
}

export const exerciseSetBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-set'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    audioCue: ebookAudioCueSchema.optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    parts: z.array(exerciseSetPartSchema).min(2),
  }),
}).superRefine(refineExerciseSet)

export const ebookBlockSchema = z.discriminatedUnion('kind', [
  sectionHeadingBlockSchema,
  pageNoteBlockSchema,
  dividerBlockSchema,
  vocabGridBlockSchema,
  vocabStripBlockSchema,
  glossaryBoxBlockSchema,
  dialogueBlockSchema,
  readingPassageBlockSchema,
  grammarBoxBlockSchema,
  exampleBoxBlockSchema,
  cueTableBlockSchema,
  hangeulStrokeTableBlockSchema,
  exerciseFillBlockSchema,
  exerciseChoiceBlockSchema,
  exerciseMatchBlockSchema,
  exerciseOrderBlockSchema,
  exerciseWriteBlockSchema,
  exerciseTableBlockSchema,
  exerciseSetBlockSchema,
  speakingDrillBlockSchema,
  artifactCardBlockSchema,
  illustrationBlockSchema,
  illustrationGalleryBlockSchema,
  labeledDiagramBlockSchema,
  chartBlockSchema,
  customBlockSchema,
])

export type EbookBlock = z.infer<typeof ebookBlockSchema>
export type EbookBlockKind = EbookBlock['kind']
export const EXERCISE_BLOCK_KINDS = [
  'exercise-fill',
  'exercise-choice',
  'exercise-match',
  'exercise-order',
  'exercise-write',
  'exercise-table',
  'exercise-set',
] as const
export type EbookExerciseBlockKind = (typeof EXERCISE_BLOCK_KINDS)[number]
export type EbookExerciseBlock = Extract<EbookBlock, { kind: EbookExerciseBlockKind }>
export type EbookContentBlock = Exclude<EbookBlock, { kind: EbookExerciseBlockKind }>
export type EbookExerciseSetBlock = Extract<EbookBlock, { kind: 'exercise-set' }>
export type EbookExerciseSetPartBlock = Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>

export function exerciseSetPartBlocks(block: EbookExerciseSetBlock): EbookExerciseSetPartBlock[] {
  return block.payload.parts.map(
    (part) => ({ kind: part.kind, blockId: block.blockId, exerciseVersion: block.exerciseVersion, ...(part.appearance === undefined ? {} : { appearance: part.appearance }), payload: part.payload }) as EbookExerciseSetPartBlock,
  )
}

export function assertNever(value: never, context = 'value'): never {
  throw new Error(`Unhandled ${context}: ${JSON.stringify(value)}`)
}

const EXERCISE_KIND_FLAGS: Readonly<Record<EbookBlockKind, boolean>> = {
  'section-heading': false,
  'page-note': false,
  divider: false,
  'vocab-grid': false,
  'vocab-strip': false,
  'glossary-box': false,
  dialogue: false,
  'reading-passage': false,
  'grammar-box': false,
  'example-box': false,
  'cue-table': false,
  'hangeul-stroke-table': false,
  'exercise-fill': true,
  'exercise-choice': true,
  'exercise-match': true,
  'exercise-order': true,
  'exercise-write': true,
  'exercise-table': true,
  'exercise-set': true,
  'speaking-drill': false,
  'artifact-card': false,
  illustration: false,
  'illustration-gallery': false,
  'labeled-diagram': false,
  chart: false,
  custom: false,
}

export function isExerciseBlock(block: EbookBlock): block is EbookExerciseBlock {
  return EXERCISE_KIND_FLAGS[block.kind]
}

export const CORE_BLOCK_KINDS: readonly EbookBlockKind[] = [
  'section-heading',
  'page-note',
  'divider',
  'vocab-grid',
  'vocab-strip',
  'glossary-box',
  'dialogue',
  'reading-passage',
  'grammar-box',
  'example-box',
  'cue-table',
  'hangeul-stroke-table',
  'exercise-fill',
  'exercise-choice',
  'exercise-match',
  'exercise-order',
  'exercise-write',
  'exercise-table',
  'exercise-set',
  'speaking-drill',
  'artifact-card',
  'illustration',
  'illustration-gallery',
  'labeled-diagram',
  'chart',
  'custom',
] as const

const CORE_BLOCK_KIND_SET: ReadonlySet<string> = new Set(CORE_BLOCK_KINDS)

export function isKnownEbookBlockKind(kind: string): kind is EbookBlockKind {
  return CORE_BLOCK_KIND_SET.has(kind)
}
