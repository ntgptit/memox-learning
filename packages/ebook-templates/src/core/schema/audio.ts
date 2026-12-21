import { z } from 'zod'

import { scopedIdSchema } from './ids.ts'

export const ebookAudioCueSchema = z
  .object({
    cueId: scopedIdSchema,
    trackKey: z.string().trim().min(1).optional(),
    assetId: z.string().trim().min(1).nullable().optional(),
    label: z.string().trim().min(1).optional(),
    startMs: z.number().int().nonnegative().optional(),
    endMs: z.number().int().positive().optional(),
    transcriptFallback: z.string().trim().min(1).optional(),
  })
  .superRefine((cue, ctx) => {
    if (!cue.trackKey && !cue.assetId) {
      ctx.addIssue({
        code: 'custom',
        path: ['trackKey'],
        message: 'Audio cue must specify either trackKey or assetId',
      })
    }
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

export type EbookAudioCue = z.infer<typeof ebookAudioCueSchema>

export function validateAudioCueDuration(cue: EbookAudioCue, durationMs: number): boolean {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return false
  if (cue.endMs === undefined) return true
  return cue.endMs <= durationMs
}
