import { z } from 'zod'

import { scopedIdSchema } from '../ids.ts'
import { parseInlineNodes, type InlineNode } from '../inline-text.ts'
import { BLANK_LABEL_PLACEMENTS, LINE_BUBBLES } from './base.ts'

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

interface ExerciseFillContextCandidate {
  itemId: string
  acceptedAnswers?: readonly string[]
  segments?: readonly ExerciseFillSegment[]
  lines?: ReadonlyArray<{ segments: readonly ExerciseFillSegment[] }>
}

export function refineExerciseFillContextItem(item: ExerciseFillContextCandidate, ctx: z.RefinementCtx): void {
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

export function refineTargetLabelPlacements(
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

export function refineFillBlankSegment(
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
