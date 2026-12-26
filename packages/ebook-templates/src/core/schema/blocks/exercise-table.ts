import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { scopedIdSchema } from '../ids.ts'
import { exerciseBaseSchema } from './base.ts'
import { refineTableGroups, tableColumnGroupSchema, tableRowGroupIdSchema } from './table-groups.ts'

export const exerciseTableCellSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('static'),
    text: z.string(),
  }),
  z.object({
    kind: z.literal('input'),
    itemId: scopedIdSchema,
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
      headers: z.array(z.string().trim().min(1)).min(1),
      rows: z.array(exerciseTableRowSchema).min(1),
    })
    .superRefine((payload, ctx) => refineTableGroups(payload, ctx, (cell) => (cell as ExerciseTableCell).kind === 'static')),
})
