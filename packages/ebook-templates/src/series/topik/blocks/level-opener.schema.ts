import { z } from 'zod'

import { registerCustomBlockValidator, type CustomBlockDescriptor } from '../../../core/schema/index.ts'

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

export const levelOpenerDescriptor: CustomBlockDescriptor = {
  printedTexts: (data) => {
    const texts: unknown[] = [data.levelNumber, data.levelUnit, data.scoreLabel, data.scoreValue]
    const groups: unknown[] = Array.isArray(data.groups) ? data.groups : []
    for (const group of groups) {
      if (!group || typeof group !== 'object') continue
      const rows = (group as { rows?: unknown }).rows
      if (!Array.isArray(rows)) continue
      for (const row of rows as unknown[]) {
        if (!row || typeof row !== 'object') continue
        const nodes = (row as { nodes?: unknown }).nodes
        if (!Array.isArray(nodes)) continue
        for (const node of nodes as unknown[]) {
          if (!node || typeof node !== 'object') continue
          texts.push((node as Record<string, unknown>).label, (node as Record<string, unknown>).sublabel)
        }
      }
    }
    return texts.filter((text) => typeof text === 'string')
  },
}

registerCustomBlockValidator({
  customTypeId: TOPIK_LEVEL_OPENER_TYPE_ID,
  payloadVersion: 1,
  schema: levelOpenerDataSchema,
  descriptor: levelOpenerDescriptor,
})
