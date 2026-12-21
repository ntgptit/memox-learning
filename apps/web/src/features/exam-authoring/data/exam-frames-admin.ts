import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import type { ExamFrame, ExamFrameInput, FrameSkill, FrameStatus } from '../domain/exam-frame'

const count = z.union([z.number(), z.string()]).transform(Number)
const status = z.enum(['draft', 'active', 'retired'])

const frameSchema = z.array(
  z.object({
    id: z.string(),
    format_id: z.string(),
    format_code: z.string(),
    format_name: z.string(),
    delivery: z.string(),
    type_name: z.string().nullable(),
    level_name: z.string().nullable(),
    version: count,
    status,
    edition: z.string().nullable(),
    effective_from: z.string().nullable(),
    regulation_note: z.string(),
    skill: z.string(),
    question_count: count,
    duration_seconds: count,
    max_score: count,
    first_number: count,
    points: z.array(count).nullable(),
    bands: z.array(z.object({ level: count, min_total: count })),
    section_id: z.string().nullable(),
    group_count: count,
    consistent: z.boolean(),
    exam_count: count,
    published_count: count,
  }),
)

async function call<T>(client: SupabaseClient, name: string, args: Record<string, unknown> | undefined, schema: z.ZodType<T>): Promise<T> {
  const { data, error } = await client.rpc(name, args)
  if (error) throw error
  return schema.parse(data)
}

function isFrameSkill(skill: string): skill is FrameSkill {
  return skill === 'listening' || skill === 'reading'
}

export async function listFramesManage(client: SupabaseClient): Promise<ExamFrame[]> {
  const rows = await call(client, 'fc_exams_list_frames_manage', undefined, frameSchema)
  return rows.flatMap((row) => (isFrameSkill(row.skill) ? [{ ...row, skill: row.skill }] : [])).map((row) => ({
    id: row.id,
    formatId: row.format_id,
    formatCode: row.format_code,
    formatName: row.format_name,
    delivery: row.delivery,
    typeName: row.type_name,
    levelName: row.level_name,
    version: row.version,
    status: row.status,
    edition: row.edition,
    effectiveFrom: row.effective_from,
    regulationNote: row.regulation_note,
    skill: row.skill,
    questionCount: row.question_count,
    durationSeconds: row.duration_seconds,
    maxScore: row.max_score,
    firstNumber: row.first_number,
    points: row.points,
    bands: row.bands.map((band) => ({ level: band.level, minTotal: band.min_total })),
    sectionId: row.section_id,
    groupCount: row.group_count,
    consistent: row.consistent,
    examCount: row.exam_count,
    publishedCount: row.published_count,
  }))
}

export async function saveFrame(client: SupabaseClient, id: string | null, input: ExamFrameInput): Promise<string> {
  const frame = {
    format_id: input.formatId,
    skill: input.skill,
    edition: input.edition,
    effective_from: input.effectiveFrom,
    regulation_note: input.regulationNote,
    question_count: input.questionCount,
    duration_seconds: input.durationSeconds,
    max_score: input.maxScore,
    first_number: input.firstNumber,
    points: input.points,
    bands: input.bands.map((band) => ({ level: band.level, min_total: band.minTotal })),
  }
  return call(client, 'fc_exams_save_frame', { p_id: id, p_frame: frame }, z.string())
}

export async function setFrameStatus(client: SupabaseClient, id: string, next: Exclude<FrameStatus, 'draft'>): Promise<void> {
  const { error } = await client.rpc('fc_exams_set_frame_status', { p_id: id, p_status: next })
  if (error) throw error
}

export async function deleteFrame(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('fc_exams_delete_frame', { p_id: id })
  if (error) throw error
}
