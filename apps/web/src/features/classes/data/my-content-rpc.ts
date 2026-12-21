import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { callClassRpc } from './class-rpc'

export interface MyExam {
  id: string
  code: string
  title: string
  status: 'draft' | 'published'
  archivedAt: string | null
  formatName: string
  questionCount: number
  totalQuestions: number
}

const count = z.union([z.number(), z.string()]).transform(Number)

const examSchema = z.array(
  z.object({
    id: z.string(),
    code: z.string(),
    title: z.string(),
    status: z.enum(['draft', 'published']),
    archived_at: z.string().nullable(),
    format_name: z.string(),
    question_count: count,
    total_questions: count,
  }),
)

export async function listMyExams(client: SupabaseClient): Promise<MyExam[]> {
  return (await callClassRpc(client, 'fc_exams_list_my_exams', undefined, examSchema)).map((record) => ({
    id: record.id,
    code: record.code,
    title: record.title,
    status: record.status,
    archivedAt: record.archived_at,
    formatName: record.format_name,
    questionCount: record.question_count,
    totalQuestions: record.total_questions,
  }))
}
