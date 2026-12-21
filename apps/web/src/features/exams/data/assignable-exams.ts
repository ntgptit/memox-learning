import type { AssignableExam } from '@/features/classes'
import { getSupabaseClient } from '@/infrastructure/supabase/client'

import { modeOfKind } from '../domain/exam-model'
import { listFormats, listPublished } from './exam-catalogue'

export async function listAssignableExams(): Promise<AssignableExam[]> {
  const client = getSupabaseClient()
  if (client === null) throw new Error('no Supabase client')
  const formats = await listFormats(client)
  const lists = await Promise.all(formats.filter((format) => format.examCount > 0).map(async (format) => ({ format, exams: await listPublished(client, format.id) })))
  return lists.flatMap(({ format, exams }) =>
    exams.map((exam) => ({
      versionId: exam.versionId,
      title: exam.title,
      formatName: format.name,
      questionCount: exam.questionCount,
      minutes: Math.round(exam.sections.reduce((sum, section) => sum + section.durationSeconds, 0) / 60),
      mode: modeOfKind(exam.kind),
    })),
  )
}
