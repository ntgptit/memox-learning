import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

export const ARENA_DISPLAY_NAME_MAX_LENGTH = 60

const entrySchema = z.object({
  id: z.string(),
  eventId: z.string(),
  attemptId: z.string().nullable(),
  totalScore: z.number().nullable(),
  maxScore: z.number().nullable(),
  durationMs: z.number().nullable(),
  publicOptIn: z.boolean(),
  displayName: z.string(),
  joinedAt: z.string(),
  submittedAt: z.string().nullable(),
})

const statusSchema = z.enum(['scheduled', 'live', 'closed'])

const eventSchema = z.object({
  id: z.string(),
  examId: z.string(),
  examTitle: z.string(),
  versionId: z.string(),
  title: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  status: statusSchema,
  participantCount: z.number(),
  submittedCount: z.number(),
  myEntry: entrySchema.nullable(),
})

const joinedSchema = entrySchema.extend({ status: statusSchema })

const submittedSchema = z.object({ entry: entrySchema, rank: z.number(), percentile: z.number().nullable() })

const standingsSchema = z.object({
  eventId: z.string(),
  status: statusSchema,
  participantCount: z.number(),
  submittedCount: z.number(),
  averageScore: z.number().nullable(),
  topScore: z.number().nullable(),
  maxScore: z.number().nullable(),
  myEntry: entrySchema.nullable(),
  myRank: z.number().nullable(),
  myPercentile: z.number().nullable(),
  histogram: z.array(z.object({ from: z.number(), to: z.number(), count: z.number() })),
  leaderboard: z.array(
    z.object({
      rank: z.number(),
      displayName: z.string().nullable(),
      totalScore: z.number(),
      maxScore: z.number().nullable(),
      durationMs: z.number().nullable(),
      isMe: z.boolean(),
    }),
  ),
})

export type ArenaEntry = z.infer<typeof entrySchema>
export type ArenaEvent = z.infer<typeof eventSchema>
export type ArenaJoined = z.infer<typeof joinedSchema>
export type ArenaSubmitted = z.infer<typeof submittedSchema>
export type ArenaStandings = z.infer<typeof standingsSchema>
export type ArenaHistogramBucket = ArenaStandings['histogram'][number]
export type ArenaLeaderboardRow = ArenaStandings['leaderboard'][number]

export interface ArenaJoinOptions {
  publicOptIn?: boolean
  displayName?: string
}

export class ArenaInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ArenaInputError'
  }
}

export async function listArenaEvents(client: SupabaseClient): Promise<ArenaEvent[]> {
  const { data, error } = await client.rpc('fc_exams_list_arena_events')
  if (error) throw error
  return z.array(eventSchema).parse(data)
}

export async function joinArenaEvent(client: SupabaseClient, eventId: string, options: ArenaJoinOptions = {}): Promise<ArenaJoined> {
  const publicOptIn = options.publicOptIn === true
  const displayName = publicOptIn ? (options.displayName ?? '').trim() : ''
  if ([...displayName].length > ARENA_DISPLAY_NAME_MAX_LENGTH) throw new ArenaInputError('the display name is too long')
  const { data, error } = await client.rpc('fc_exams_join_arena_event', { p_event_id: eventId, p_public_opt_in: publicOptIn, p_display_name: displayName })
  if (error) throw error
  return joinedSchema.parse(data)
}

export async function submitArenaEntry(client: SupabaseClient, eventId: string, attemptId: string): Promise<ArenaSubmitted> {
  const { data, error } = await client.rpc('fc_exams_submit_arena_entry', { p_event_id: eventId, p_attempt_id: attemptId })
  if (error) throw error
  return submittedSchema.parse(data)
}

export async function getArenaStandings(client: SupabaseClient, eventId: string): Promise<ArenaStandings> {
  const { data, error } = await client.rpc('fc_exams_get_arena_standings', { p_event_id: eventId })
  if (error) throw error
  return standingsSchema.parse(data)
}
