import { z } from 'zod'

import {
  highlightedTermSchema,
  registerCustomBlockValidator,
  scopedIdSchema,
  translationKey,
  type CustomBlockData,
  type CustomBlockDescriptor,
  type CustomBlockIdRef,
} from '../../../core/schema/index.ts'

export const TOPIK_LISTENING_TRANSCRIPT_TYPE_ID = 'topik/topik-2-recipe:listening-transcript'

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

function linesOf(data: CustomBlockData): Array<Record<string, unknown>> {
  if (!Array.isArray(data.lines)) return []
  return data.lines.filter((line): line is Record<string, unknown> => typeof line === 'object' && line !== null)
}

/** The print gives the script of a listening question with its answer: the reader sees it once the question is checked. */
export const listeningTranscriptDescriptor: CustomBlockDescriptor = {
  revealPolicy: 'after-check',
  ownerHint: (data) => ({
    heading: typeof data.title === 'string' ? data.title : '',
    lines: linesOf(data).map((line) => (typeof line.text === 'string' ? line.text : '')),
  }),
  referencedIdsAndCues: (data) => {
    const refs: CustomBlockIdRef[] = []
    const blockCue = data.audioCue as { cueId?: unknown } | null | undefined
    if (typeof blockCue?.cueId === 'string') refs.push({ scope: 'cue', id: blockCue.cueId, path: ['audioCue', 'cueId'] })
    if (!Array.isArray(data.lines)) return refs
    data.lines.forEach((line: unknown, idx) => {
      if (!line || typeof line !== 'object') return
      const rec = line as { lineId?: unknown; audioCue?: { cueId?: unknown } | null }
      if (typeof rec.lineId === 'string') refs.push({ scope: 'line', id: rec.lineId, path: ['lines', idx, 'lineId'] })
      if (typeof rec.audioCue?.cueId === 'string') refs.push({ scope: 'cue', id: rec.audioCue.cueId, path: ['lines', idx, 'audioCue', 'cueId'] })
    })
    return refs
  },
  printedTexts: (data) => [data.title, ...linesOf(data).map((line) => line.text)].filter((text) => typeof text === 'string'),
  translationKeys: (data) => linesOf(data).flatMap((line) => (typeof line.lineId === 'string' ? [translationKey.line(line.lineId)] : [])),
}

registerCustomBlockValidator({
  customTypeId: TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
  payloadVersion: 1,
  schema: listeningTranscriptDataSchema,
  descriptor: listeningTranscriptDescriptor,
})
