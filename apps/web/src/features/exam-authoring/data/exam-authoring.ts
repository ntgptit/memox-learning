import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import {
  mediaToPublish,
  NEW_OPTIONS,
  type AudioMode,
  type ExamAuthoring,
  type ExamFrame,
  type ExamPatch,
  type GroupDraft,
  type GroupTemplate,
  type NewExamDraft,
  type QuestionDraft,
} from '../domain/exam-authoring'

import { publishExam } from './exam-builder-admin'
import { publishMedia } from '@/features/media'

const count = z.union([z.number(), z.string()]).transform(Number)
const skill = z.enum(['listening', 'reading'])
const audioMode = z.enum(['single', 'per_group', 'per_question'])

const frameSchema = z.array(
  z.object({
    blueprint_id: z.string(),
    format_code: z.string(),
    format_name: z.string(),
    skill,
    question_count: count,
    duration_seconds: count,
    max_score: count,
  }),
)

const mediaSchema = z
  .object({ id: z.string(), name: z.string(), kind: z.enum(['audio', 'image', 'document', 'video']), status: z.enum(['draft', 'published']) })
  .nullable()
  .optional()
  .transform((media) => media ?? null)

const exampleSchema = z
  .object({ stem: z.string().optional().default(''), options: z.array(z.string()).optional().default([]), answer: z.number().nullable().optional().default(null) })
  .nullable()
  .optional()
  .transform((example) => example ?? null)

const questionSchema = z.object({
  id: z.string(),
  number: count,
  type: z.enum(['mcq', 'fill']),
  prompt: z.string(),
  stem_boxes: z.array(z.string()).nullable().optional(),
  media: mediaSchema,
  points: count,
  options: z.array(z.object({ body: z.string(), media: mediaSchema })),
  correct: z.unknown().optional(),
  accepted: z.unknown().optional(),
  explanation: z.string().nullable().optional(),
  tag_ids: z.array(z.string()).nullable().optional(),
})

const templateSchema = z
  .object({
    label: z.string(),
    question_count: count,
    has_passage: z.boolean(),
    has_passage_image: z.boolean(),
    has_transcript: z.boolean(),
    question_content: z.enum(['text', 'image']),
    question_contents: z.array(z.enum(['text', 'image'])).nullable().optional(),
    has_example: z.boolean().optional(),
    instruction: z.string().nullable().optional(),
  })
  .nullable()
  .optional()
  .transform(
    (template): GroupTemplate | null =>
      template == null
        ? null
        : {
            label: template.label,
            questionCount: template.question_count,
            hasPassage: template.has_passage,
            hasPassageImage: template.has_passage_image,
            hasTranscript: template.has_transcript,
            questionContent: template.question_content,
            questionContents: template.question_contents ?? null,
            hasExample: template.has_example ?? false,
            instruction: template.instruction ?? '',
          },
  )

const groupSchema = z.object({
  id: z.string(),
  template_group_id: z.string().nullable().optional(),
  template: templateSchema,
  position: count,
  first_number: count,
  instruction: z.string().nullable().optional(),
  example: exampleSchema,
  body: z.string().nullable().optional(),
  transcript: z.string().nullable().optional(),
  media: mediaSchema,
  audio_start_ms: z.number().nullable().optional(),
  option_kind: z.enum(['text', 'image', 'image_text']),
  option_columns: z.union([z.literal(1), z.literal(2), z.literal(4)]),
  prompt_mode: z.enum(['shown', 'hidden']),
  source_id: z.string().nullable().optional(),
  questions: z.array(questionSchema),
})

const authoringSchema = z.object({
  exam: z.object({
    id: z.string(),
    title: z.string(),
    code: z.string(),
    status: z.enum(['draft', 'published']),
    audio_mode: audioMode.nullable(),
    audio_media: mediaSchema,
    personal: z.boolean(),
    kind: z.enum(['test', 'practice']).catch('test'),
    kind_locked: z.boolean().catch(true),
  }),
  frame: z.object({
    format_code: z.string(),
    format_name: z.string(),
    skill,
    question_count: count,
    duration_seconds: count,
    max_score: count,
    points: z.array(z.number()).nullable().optional(),
    first_number: count.optional(),
  }),
  groups: z.array(groupSchema),
})

const idSchema = z.string()

async function call<T>(client: SupabaseClient, name: string, args: Record<string, unknown> | undefined, schema: z.ZodType<T>): Promise<T> {
  const { data, error } = await client.rpc(name, args)
  if (error) throw error
  return schema.parse(data)
}

async function run(client: SupabaseClient, name: string, args: Record<string, unknown>): Promise<void> {
  const { error } = await client.rpc(name, args)
  if (error) throw error
}

export async function listFrames(client: SupabaseClient): Promise<ExamFrame[]> {
  return (await call(client, 'fc_exams_list_frames', undefined, frameSchema)).map((record) => ({
    blueprintId: record.blueprint_id,
    formatCode: record.format_code,
    formatName: record.format_name,
    skill: record.skill,
    questionCount: record.question_count,
    durationSeconds: record.duration_seconds,
    maxScore: record.max_score,
  }))
}

export async function createExam(client: SupabaseClient, draft: NewExamDraft): Promise<string> {
  return call(
    client,
    'fc_exams_create_exam',
    { p_title: draft.title.trim(), p_code: draft.code.trim().toLowerCase(), p_blueprint_id: draft.blueprintId, p_audio_mode: draft.audioMode, p_personal: draft.personal, p_kind: draft.kind },
    idSchema,
  )
}

export async function applyGroupTemplates(client: SupabaseClient, examId: string): Promise<number> {
  return call(client, 'fc_exams_apply_group_templates', { p_exam: examId }, count)
}

export async function updateExam(client: SupabaseClient, id: string, patch: ExamPatch): Promise<void> {
  await run(client, 'fc_exams_update_exam', {
    p_id: id,
    p_title: patch.title.trim(),
    p_code: patch.code.trim().toLowerCase(),
    p_audio_mode: patch.audioMode,
    p_audio_media_id: patch.audioMode === 'single' ? patch.audioMediaId : null,
    ...(patch.kind === undefined ? {} : { p_kind: patch.kind }),
  })
}

export async function readAuthoring(client: SupabaseClient, id: string): Promise<ExamAuthoring | null> {
  const { data, error } = await client.rpc('fc_exams_get_authoring', { p_id: id })
  if (error && (error.code === '42501' || error.code === '22023')) return null
  if (error) throw error
  if (data === null) return null
  const record = authoringSchema.parse(data)
  return {
    exam: {
      id: record.exam.id,
      title: record.exam.title,
      code: record.exam.code,
      status: record.exam.status,
      audioMode: record.exam.audio_mode as AudioMode | null,
      audioMedia: record.exam.audio_media,
      personal: record.exam.personal,
      kind: record.exam.kind,
      kindLocked: record.exam.kind_locked,
    },
    frame: {
      formatCode: record.frame.format_code,
      formatName: record.frame.format_name,
      skill: record.frame.skill,
      questionCount: record.frame.question_count,
      durationSeconds: record.frame.duration_seconds,
      maxScore: record.frame.max_score,
      points: record.frame.points ?? null,
      firstNumber: record.frame.first_number ?? 1,
    },
    groups: record.groups.map((group) => ({
      id: group.id,
      templateGroupId: group.template_group_id ?? null,
      template: group.template,
      position: group.position,
      firstNumber: group.first_number,
      instruction: group.instruction ?? '',
      example: group.example,
      body: group.body ?? '',
      transcript: group.transcript ?? '',
      media: group.media,
      audioStartMs: group.audio_start_ms ?? null,
      optionKind: group.option_kind,
      optionColumns: group.option_columns,
      promptMode: group.prompt_mode,
      sourceId: group.source_id ?? null,
      questions: group.questions.map((question) => ({
        id: question.id,
        number: question.number,
        type: question.type,
        prompt: question.prompt,
        stemBoxes: question.stem_boxes ?? [],
        media: question.media,
        points: question.points,
        options: question.options.map((option) => ({ body: option.body, media: option.media })),
        correct: typeof question.correct === 'number' ? question.correct : null,
        accepted: Array.isArray(question.accepted) ? question.accepted.filter((answer): answer is string => typeof answer === 'string') : [],
        explanation: question.explanation ?? '',
        tagIds: question.tag_ids ?? [],
      })),
    })),
  }
}

function groupJson(draft: GroupDraft): Record<string, unknown> {
  return {
    instruction: draft.instruction.trim(),
    example: draft.example,
    body: draft.body,
    transcript: draft.transcript,
    media_id: draft.media?.id ?? null,
    audio_start_ms: draft.audioStartMs,
    option_kind: draft.optionKind,
    option_columns: draft.optionColumns,
    prompt_mode: draft.promptMode,
    source_id: draft.sourceId,
  }
}

export async function saveGroup(client: SupabaseClient, examId: string, id: string | null, draft: GroupDraft): Promise<string> {
  return call(client, 'fc_exams_save_group', { p_exam: examId, p_id: id, p_group: groupJson(draft) }, idSchema)
}

export async function saveGroupAt(client: SupabaseClient, examId: string, position: number, draft: GroupDraft): Promise<string> {
  return call(client, 'fc_exams_save_group_at', { p_exam: examId, p_position: position, p_group: groupJson(draft) }, idSchema)
}

export async function placeGroup(client: SupabaseClient, examId: string, id: string, position: number): Promise<void> {
  await run(client, 'fc_exams_place_group', { p_exam: examId, p_id: id, p_position: position })
}

export async function deleteGroup(client: SupabaseClient, examId: string, id: string): Promise<void> {
  await run(client, 'fc_exams_delete_group', { p_exam: examId, p_id: id })
}

export async function moveGroup(client: SupabaseClient, examId: string, id: string, delta: -1 | 1): Promise<void> {
  await run(client, 'fc_exams_move_group', { p_exam: examId, p_id: id, p_delta: delta })
}

export async function saveQuestion(client: SupabaseClient, examId: string, groupId: string, id: string | null, draft: QuestionDraft): Promise<string> {
  const mcq = draft.type === 'mcq'
  return call(
    client,
    'fc_exams_save_question',
    {
      p_exam: examId,
      p_group: groupId,
      p_id: id,
      p_question: {
        type: draft.type,
        prompt: draft.prompt.trim(),
        stem_boxes: draft.stemBoxes.map((stem) => stem.trim()).filter((stem) => stem !== ''),
        media_id: draft.media?.id ?? null,
        points: draft.points,
        options: mcq ? draft.options.map((option) => ({ body: option.body.trim(), media_id: option.media?.id ?? null })) : [],
        correct: mcq ? draft.correct : null,
        accepted: mcq ? null : draft.accepted,
        explanation: draft.explanation.trim(),
        tag_ids: draft.tagIds,
      },
    },
    idSchema,
  )
}

export async function addBlankQuestions(client: SupabaseClient, examId: string, groupId: string, howMany: number): Promise<number> {
  return call(client, 'fc_exams_add_blank_questions', { p_exam: examId, p_group: groupId, p_count: howMany, p_options: NEW_OPTIONS }, count)
}

export async function setAnswers(client: SupabaseClient, examId: string, answers: readonly { number: number; correct: number }[]): Promise<number> {
  return call(client, 'fc_exams_set_answers', { p_exam: examId, p_answers: answers.map(({ number, correct }) => ({ number, correct })) }, count)
}

export async function deleteQuestion(client: SupabaseClient, examId: string, id: string): Promise<void> {
  await run(client, 'fc_exams_delete_question', { p_exam: examId, p_id: id })
}

export async function publishWithMedia(client: SupabaseClient, authoring: Pick<ExamAuthoring, 'exam' | 'groups'>): Promise<void> {
  if (!authoring.exam.personal) {
    for (const id of mediaToPublish(authoring)) await publishMedia(client, id)
  }
  await publishExam(client, authoring.exam.id)
}
