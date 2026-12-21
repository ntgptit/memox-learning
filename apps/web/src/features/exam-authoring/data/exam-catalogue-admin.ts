import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import type { ExamCatalogue, ExamFormatInput, ExamTypeInput } from '../domain/exam-catalogue'

const count = z.union([z.number(), z.string()]).transform(Number)

const catalogueSchema = z.object({
  types: z.array(z.object({ id: z.string(), code: z.string(), name: z.string(), sort_order: count, active: z.boolean(), format_count: count })),
  formats: z.array(
    z.object({
      id: z.string(),
      type_id: z.string().nullable(),
      code: z.string(),
      level_code: z.string().nullable(),
      level_name: z.string().nullable(),
      delivery: z.enum(['pbt', 'ibt']),
      name: z.string(),
      active: z.boolean(),
      frame_count: count,
      exam_count: count,
    }),
  ),
})

async function call<T>(client: SupabaseClient, name: string, args: Record<string, unknown> | undefined, schema: z.ZodType<T>): Promise<T> {
  const { data, error } = await client.rpc(name, args)
  if (error) throw error
  return schema.parse(data)
}

export async function listExamCatalogue(client: SupabaseClient): Promise<ExamCatalogue> {
  const record = await call(client, 'fc_exams_list_exam_catalogue', undefined, catalogueSchema)
  return {
    types: record.types.map((row) => ({ id: row.id, code: row.code, name: row.name, sortOrder: row.sort_order, active: row.active, formatCount: row.format_count })),
    formats: record.formats.map((row) => ({
      id: row.id,
      typeId: row.type_id,
      code: row.code,
      levelCode: row.level_code,
      levelName: row.level_name,
      delivery: row.delivery,
      name: row.name,
      active: row.active,
      frameCount: row.frame_count,
      examCount: row.exam_count,
    })),
  }
}

export async function saveExamType(client: SupabaseClient, input: ExamTypeInput): Promise<string> {
  return call(client, 'fc_exams_save_exam_type', { p_id: input.id, p_code: input.code, p_name: input.name, p_sort_order: input.sortOrder, p_active: input.active }, z.string())
}

export async function saveExamFormat(client: SupabaseClient, input: ExamFormatInput): Promise<string> {
  return call(
    client,
    'fc_exams_save_exam_format',
    { p_id: input.id, p_type_id: input.typeId, p_level_code: input.levelCode, p_level_name: input.levelName, p_delivery: input.delivery, p_name: input.name, p_active: input.active },
    z.string(),
  )
}
