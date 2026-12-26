import { z } from 'zod'

import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { EXERCISE_GROUP_MEDIA_PLACEMENTS, type ExerciseGroupMediaPlacement, widthPercentSchema } from './base.ts'
import { isExerciseFillContextItem } from './exercise-fill-segments.ts'

const exerciseItemGroupFields = {
  groupId: scopedIdSchema,
  prompt: z.string().trim().min(1).optional(),
  assetId: mediaAssetIdSchema.optional(),
  alt: z.string().trim().min(1).optional(),
}

export function exerciseItemGroupSchema<T extends z.ZodType<{ itemId: string }>>(item: T) {
  return z.object({ ...exerciseItemGroupFields, items: z.array(item).min(1) })
}

export function exerciseFillItemGroupSchema<T extends z.ZodType<{ itemId: string }>>(item: T) {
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
