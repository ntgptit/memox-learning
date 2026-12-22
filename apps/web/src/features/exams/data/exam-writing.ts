import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { wongojiCellCount, WRITING_MAX_BODY_CHARS } from '../domain/wongoji'
import { callExamCoach, coachQuotaSchema, type CoachLocale } from './exam-coach'

export const WRITING_TEACHER_MAX_SCORE = 50
export const WRITING_FEEDBACK_MAX_LENGTH = 2000

const promptSchema = z.object({
  id: z.string(),
  formatId: z.string().nullable(),
  taskNumber: z.number(),
  title: z.string(),
  prompt: z.string(),
  chartData: z.unknown().nullable().optional().transform((value) => value ?? null),
  minChars: z.number(),
  maxChars: z.number(),
  sampleBand5: z.string(),
  sampleBand6: z.string(),
  createdAt: z.string(),
})

const criteriaSchema = z.object({ taskFulfillment: z.number(), coherence: z.number(), vocabularyGrammar: z.number(), mechanics: z.number() })

const aiRubricSchema = z.object({
  source: z.literal('ai'),
  overallPercent: z.number(),
  criteria: criteriaSchema,
  comments: z.array(z.string()),
  locale: z.enum(['vi', 'en', 'ko']).optional(),
})

const submissionSchema = z.object({
  id: z.string(),
  promptId: z.string(),
  assignmentId: z.string().nullable(),
  body: z.string(),
  charCount: z.number(),
  status: z.enum(['draft', 'submitted', 'graded']),
  aiRubric: aiRubricSchema.nullable().catch(null),
  teacherScore: z.number().nullable(),
  teacherFeedback: z.string().nullable(),
  teacherId: z.string().nullable(),
  submittedAt: z.string().nullable(),
  gradedAt: z.string().nullable(),
  updatedAt: z.string(),
})

const feedbackSchema = z.discriminatedUnion('source', [
  z.object({ source: z.literal('model'), rubric: aiRubricSchema, quota: coachQuotaSchema }),
  z.object({ source: z.literal('unavailable'), quota: coachQuotaSchema }),
])

export type WritingPrompt = z.infer<typeof promptSchema>
export type WritingAiRubric = z.infer<typeof aiRubricSchema>
export type WritingSubmission = z.infer<typeof submissionSchema>
export type WritingFeedback = z.infer<typeof feedbackSchema>
export type WritingStatus = WritingSubmission['status']

export interface WritingDraft {
  id?: string | null
  promptId: string
  assignmentId?: string | null
  body: string
  submit?: boolean
}

export class WritingInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'WritingInputError'
  }
}

export async function listWritingPrompts(client: SupabaseClient, formatId: string | null = null): Promise<WritingPrompt[]> {
  const { data, error } = await client.rpc('fc_exams_list_writing_prompts', { p_format_id: formatId })
  if (error) throw error
  return z.array(promptSchema).parse(data)
}

export async function listMyWritingSubmissions(client: SupabaseClient, promptId: string | null = null): Promise<WritingSubmission[]> {
  const { data, error } = await client.rpc('fc_exams_list_my_writing_submissions', { p_prompt_id: promptId })
  if (error) throw error
  return z.array(submissionSchema).parse(data)
}

export async function saveWritingSubmission(client: SupabaseClient, draft: WritingDraft): Promise<WritingSubmission> {
  const body = draft.body.normalize('NFC').replace(/\r/g, '')
  if ([...body].length > WRITING_MAX_BODY_CHARS) throw new WritingInputError('the writing is too long')
  if (draft.submit === true && body.trim() === '') throw new WritingInputError('write something before submitting')
  const { data, error } = await client.rpc('fc_exams_save_writing_submission', {
    p_submission: { id: draft.id ?? null, prompt_id: draft.promptId, assignment_id: draft.assignmentId ?? null, body, char_count: wongojiCellCount(body), submit: draft.submit === true },
  })
  if (error) throw error
  return submissionSchema.parse(data)
}

export interface TeacherGrade {
  submissionId: string
  score: number
  feedback: string
}

export async function teacherGradeWriting(client: SupabaseClient, { submissionId, score, feedback }: TeacherGrade): Promise<WritingSubmission> {
  if (!Number.isInteger(score) || score < 0 || score > WRITING_TEACHER_MAX_SCORE) throw new WritingInputError('the score is out of range')
  if (feedback.length > WRITING_FEEDBACK_MAX_LENGTH) throw new WritingInputError('the feedback is too long')
  const { data, error } = await client.rpc('fc_exams_teacher_grade_writing', { p_submission_id: submissionId, p_score: score, p_feedback: feedback })
  if (error) throw error
  return submissionSchema.parse(data)
}

export async function requestWritingFeedback(client: SupabaseClient, submissionId: string, locale: CoachLocale): Promise<WritingFeedback> {
  return feedbackSchema.parse(await callExamCoach(client, { action: 'writing', submissionId, locale }))
}
