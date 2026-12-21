import { z } from 'zod'

import {
  chartPayloadSchema,
  highlightedTermSchema,
  registerCustomBlockValidator,
  scopedIdSchema,
} from '../../../../core/schema/index.ts'

export const TOPIK_Q53_INFOGRAPHIC_TYPE_ID = 'topik/topik-2-recipe:q53-infographic'
export const TOPIK_LEVEL_OPENER_TYPE_ID = 'topik/topik-2-recipe:level-opener'
export const TOPIK_RECIPE_PATTERN_TYPE_ID = 'topik/topik-2-recipe:recipe-pattern'
export const TOPIK_LISTENING_TRANSCRIPT_TYPE_ID = 'topik/topik-2-recipe:listening-transcript'

const q53MetaItemSchema = z
  .object({
    label: z.string().trim().min(1),
    value: z.string().trim().min(1),
  })
  .strict()

const q53PanelSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('chart'),
      title: z.string().trim().min(1).optional(),
      chart: chartPayloadSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal('ranked-table'),
      title: z.string().trim().min(1).optional(),
      columns: z.array(z.string().trim().min(1)).min(1).max(4).optional(),
      rows: z
        .array(
          z
            .object({
              rank: z.string().trim().min(1),
              cells: z.array(z.string().trim().min(1)).min(1).max(4),
            })
            .strict(),
        )
        .min(1),
    })
    .strict(),
  z
    .object({
      kind: z.literal('bullets'),
      title: z.string().trim().min(1).optional(),
      items: z.array(z.string().trim().min(1)).min(1),
    })
    .strict(),
])

export const q53InfographicDataSchema = z
  .object({
    layout: z.enum(['rounded', 'split-grid']).optional(),
    meta: z.array(q53MetaItemSchema).min(1).max(6).optional(),
    panels: z.array(q53PanelSchema).min(1).max(3),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.layout === 'split-grid' && data.panels.length !== 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['panels'],
        message: 'split-grid layout requires exactly 2 panels',
      })
    }
    data.panels.forEach((panel, panelIdx) => {
      if (panel.kind !== 'ranked-table') return
      const expectedWidth = panel.columns?.length ?? panel.rows[0]?.cells.length ?? 0
      panel.rows.forEach((row, rowIdx) => {
        if (row.cells.length !== expectedWidth) {
          ctx.addIssue({
            code: 'custom',
            path: ['panels', panelIdx, 'rows', rowIdx, 'cells'],
            message: `ranked-table row has ${String(row.cells.length)} cells but expected ${String(expectedWidth)}`,
          })
        }
      })
    })
  })

export type Q53InfographicData = z.infer<typeof q53InfographicDataSchema>

const levelOpenerNodeSchema = z
  .object({
    label: z.string().trim().min(1),
    sublabel: z.string().trim().min(1).optional(),
  })
  .strict()

const levelOpenerRowSchema = z
  .object({
    nodes: z.array(levelOpenerNodeSchema).min(1).max(4),
  })
  .strict()

export const levelOpenerDataSchema = z
  .object({
    levelNumber: z.string().trim().min(1).max(4),
    levelUnit: z.string().trim().min(1).max(8).optional(),
    scoreLabel: z.string().trim().min(1),
    scoreValue: z.string().trim().min(1),
    groups: z
      .array(
        z
          .object({
            groupId: z.string().trim().min(1),
            rows: z.array(levelOpenerRowSchema).min(1),
          })
          .strict(),
      )
      .min(1),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seen = new Set<string>()
    data.groups.forEach((group, idx) => {
      if (seen.has(group.groupId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['groups', idx, 'groupId'],
          message: `duplicate groupId "${group.groupId}"`,
        })
      }
      seen.add(group.groupId)
    })
  })

export type LevelOpenerData = z.infer<typeof levelOpenerDataSchema>

const chatPatternDataSchema = z
  .object({
    variant: z.literal('chat-pattern'),
    title: z.string().trim().min(1),
    summaryPair: z
      .object({
        leftSpeaker: z.string().trim().min(1),
        leftText: z.string().trim().min(1),
        rightSpeaker: z.string().trim().min(1),
        rightText: z.string().trim().min(1),
      })
      .strict()
      .optional(),
    turns: z
      .array(
        z
          .object({
            speaker: z.enum(['male', 'female']),
            expressions: z.array(z.string().trim().min(1)).max(12).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(8),
    tip: z.string().trim().min(1).optional(),
  })
  .strict()

const formulaPatternDataSchema = z
  .object({
    variant: z.literal('formula'),
    lead: z.string().trim().min(1).optional(),
    formula: z.string().trim().min(1),
    choices: z.array(z.string().trim().min(1)).min(1).max(6).optional(),
    steps: z.array(z.string().trim().min(1)).min(1).max(6).optional(),
  })
  .strict()

export const recipePatternDataSchema = z.discriminatedUnion('variant', [
  chatPatternDataSchema,
  formulaPatternDataSchema,
])

export type RecipePatternData = z.infer<typeof recipePatternDataSchema>

const listeningTranscriptAudioCueSchema = z
  .object({
    cueId: scopedIdSchema,
    trackKey: z.string().trim().min(1),
    assetId: z.never().optional(),
    label: z.string().trim().min(1).optional(),
    startMs: z.number().int().nonnegative().optional(),
    endMs: z.number().int().positive().optional(),
    transcriptFallback: z.string().trim().min(1).optional(),
  })
  .strict()
  .superRefine((cue, ctx) => {
    const hasStart = cue.startMs !== undefined
    const hasEnd = cue.endMs !== undefined
    if (hasStart !== hasEnd) {
      ctx.addIssue({
        code: 'custom',
        path: hasStart ? ['endMs'] : ['startMs'],
        message: 'startMs and endMs must either both be omitted (whole track) or both be provided (audio clip)',
      })
      return
    }
    if (hasStart && hasEnd && (cue.startMs as number) >= (cue.endMs as number)) {
      ctx.addIssue({
        code: 'custom',
        path: ['endMs'],
        message: 'endMs must be strictly greater than startMs',
      })
    }
  })

const listeningTranscriptLineSchema = z
  .object({
    lineId: scopedIdSchema,
    speakerId: scopedIdSchema,
    text: z.string().trim().min(1),
    audioCue: listeningTranscriptAudioCueSchema.optional(),
    highlightedTerms: z.array(highlightedTermSchema).optional(),
  })
  .strict()

export const listeningTranscriptDataSchema = z
  .object({
    title: z.string().trim().min(1).optional(),
    audioCue: listeningTranscriptAudioCueSchema.optional(),
    speakers: z
      .array(
        z
          .object({
            speakerId: scopedIdSchema,
            name: z.string().trim().min(1),
          })
          .strict(),
      )
      .min(1),
    lines: z.array(listeningTranscriptLineSchema).min(1),
  })
  .strict()
  .superRefine((data, ctx) => {
    const speakerIds = new Set(data.speakers.map((s) => s.speakerId))
    const seenLineIds = new Set<string>()
    data.lines.forEach((line, idx) => {
      if (!speakerIds.has(line.speakerId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines', idx, 'speakerId'],
          message: `speakerId "${line.speakerId}" is not declared in speakers`,
        })
      }
      if (seenLineIds.has(line.lineId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines', idx, 'lineId'],
          message: `duplicate lineId "${line.lineId}"`,
        })
      }
      seenLineIds.add(line.lineId)
    })
  })

export type ListeningTranscriptData = z.infer<typeof listeningTranscriptDataSchema>

registerCustomBlockValidator({
  customTypeId: TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
  payloadVersion: 1,
  schema: q53InfographicDataSchema,
})

registerCustomBlockValidator({
  customTypeId: TOPIK_LEVEL_OPENER_TYPE_ID,
  payloadVersion: 1,
  schema: levelOpenerDataSchema,
})

registerCustomBlockValidator({
  customTypeId: TOPIK_RECIPE_PATTERN_TYPE_ID,
  payloadVersion: 1,
  schema: recipePatternDataSchema,
})

registerCustomBlockValidator({
  customTypeId: TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
  payloadVersion: 1,
  schema: listeningTranscriptDataSchema,
})
