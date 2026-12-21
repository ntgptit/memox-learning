import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { REMEDIATION_MAX_QUESTIONS } from '../domain/class-heatmap'

export const REMEDIATION_TITLE_MAX_LENGTH = 160

const questionSchema = z.object({
  versionId: z.string(),
  ref: z.string(),
  number: z.number(),
  skill: z.string(),
  attemptCount: z.number(),
  wrongCount: z.number(),
  blankCount: z.number(),
  wrongRate: z.number(),
})

const studentSchema = z.object({
  userId: z.string(),
  displayName: z.string().nullable(),
  attemptCount: z.number(),
  averagePercent: z.number().nullable(),
  weakestSkill: z.string().nullable(),
})

const remediationSchema = z.object({
  id: z.string(),
  classId: z.string(),
  versionId: z.string(),
  examId: z.string(),
  examTitle: z.string(),
  title: z.string(),
  questionRefs: z.array(z.string()),
  questions: z.array(z.object({ ref: z.string(), number: z.number(), skill: z.string() })),
  dueAt: z.string().nullable(),
  createdBy: z.string(),
  createdAt: z.string(),
})

const myRemediationSchema = remediationSchema.extend({ className: z.string() })

const classVersionSchema = z.object({
  versionId: z.string(),
  examId: z.string(),
  examTitle: z.string(),
  versionNumber: z.number(),
  available: z.boolean(),
})

const weakSpotsSchema = z.object({
  classId: z.string(),
  versionId: z.string().nullable(),
  attemptCount: z.number(),
  versions: z.array(classVersionSchema).default([]),
  questions: z.array(questionSchema),
  studentsNeedingHelp: z.array(studentSchema),
  remediations: z.array(remediationSchema),
})

export type ClassWeakSpots = z.infer<typeof weakSpotsSchema>
export type ClassWeakQuestion = z.infer<typeof questionSchema>
export type ClassExamVersion = z.infer<typeof classVersionSchema>
export type ClassStudentNeedingHelp = z.infer<typeof studentSchema>
export type ClassRemediation = z.infer<typeof remediationSchema>
export type MyRemediation = z.infer<typeof myRemediationSchema>

export interface RemediationDraft {
  classId: string
  versionId: string
  title: string
  questionRefs: readonly string[]
  dueAt?: string | null
}

export class RemediationInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RemediationInputError'
  }
}

export async function getClassWeakSpots(client: SupabaseClient, classId: string, versionId: string | null = null): Promise<ClassWeakSpots> {
  const { data, error } = await client.rpc('fc_exams_get_class_weak_spots', { p_class_id: classId, p_version_id: versionId })
  if (error) throw error
  return weakSpotsSchema.parse(data)
}

export async function assignClassRemediation(client: SupabaseClient, draft: RemediationDraft): Promise<string> {
  const title = draft.title.trim()
  const refs = [...new Set(draft.questionRefs)]
  if (title === '' || [...title].length > REMEDIATION_TITLE_MAX_LENGTH) throw new RemediationInputError('the title is empty or too long')
  if (refs.length === 0 || refs.length > REMEDIATION_MAX_QUESTIONS) throw new RemediationInputError('the drill needs 1 to 50 questions')
  const { data, error } = await client.rpc('fc_exams_assign_class_remediation', {
    p_class_id: draft.classId,
    p_version_id: draft.versionId,
    p_title: title,
    p_question_refs: refs,
    p_due_at: draft.dueAt ?? null,
  })
  if (error) throw error
  return z.string().parse(data)
}

export async function listMyRemediations(client: SupabaseClient): Promise<MyRemediation[]> {
  const { data, error } = await client.rpc('fc_exams_list_my_remediations')
  if (error) throw error
  return z.array(myRemediationSchema).parse(data)
}
