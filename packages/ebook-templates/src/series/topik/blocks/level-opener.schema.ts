import { z } from 'zod'

import { registerCustomBlockValidator } from '../../../core/schema/index.ts'

export const TOPIK_LEVEL_OPENER_TYPE_ID = 'topik/topik-2-recipe:level-opener'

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

registerCustomBlockValidator({
  customTypeId: TOPIK_LEVEL_OPENER_TYPE_ID,
  payloadVersion: 1,
  schema: levelOpenerDataSchema,
})
