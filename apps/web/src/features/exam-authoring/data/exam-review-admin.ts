import type { SupabaseClient } from '@supabase/supabase-js'

import type { OptionColumns } from '@/shared/lib/option-columns'

import type { Skill } from '../domain/exam-structure'

export interface ReviewMedia {
  id: string
  kind: 'audio' | 'image' | 'document' | 'video'
  mimeType: string
}

export interface ReviewQuestion {
  ref: string
  number: number
  type: 'mcq' | 'fill'
  prompt: string
  media: ReviewMedia | null
  points: number
  options: readonly { position: number; body: string; media: ReviewMedia | null }[]
  correct: number | readonly string[] | null
  explanation: string
  stemBoxes: readonly string[]
  optionColumns: OptionColumns
}

export interface ReviewGroup {
  ref: string
  skill: Skill
  kind: 'passage' | 'audio' | 'none'
  body: string
  media: ReviewMedia | null
  instruction: string
  example: { stem: string; options: readonly string[]; answer: number | null } | null
  format: { optionStyle: 'text' | 'image'; promptMode: 'shown' | 'hidden' } | null
  questions: readonly ReviewQuestion[]
}

export interface ExamReview {
  title: string
  sections: readonly { skill: Skill; questionCount: number; durationSeconds: number; maxScore: number }[]
  groups: readonly ReviewGroup[]
  version: { id: string; version: number; publishedAt: string; unpublishedAt: string | null } | null
}

interface MediaRecord {
  id: string
  kind: ReviewMedia['kind']
  mime_type: string
}

interface ReviewRecord {
  exam: { title: string }
  sections: { skill: Skill; question_count: number; duration_seconds: number; max_score: number; first_number?: number }[]
  groups: {
    skill: Skill
    ref: string
    kind: ReviewGroup['kind']
    body: string
    media: MediaRecord | null
    instruction?: string
    example?: ReviewGroup['example']
    format?: { option_style: 'text' | 'image'; prompt_mode: 'shown' | 'hidden' } | null
    questions: {
      ref: string
      type: ReviewQuestion['type']
      prompt: string
      media: MediaRecord | null
      points: number
      options: { position: number; body: string; media: MediaRecord | null }[]
      answer: { correct: number | string[] | null; explanation: string | null } | null
      stem_boxes?: string[]
      option_columns?: OptionColumns
    }[]
  }[]
  version?: { id: string; version: number; published_at: string; unpublished_at: string | null }
}

const mediaOf = (record: MediaRecord | null): ReviewMedia | null => (record === null ? null : { id: record.id, kind: record.kind, mimeType: record.mime_type })

function reviewOf(record: ReviewRecord): ExamReview {
  const offset = (record.sections[0]?.first_number ?? 1) - 1
  let overall = 0
  return {
    title: record.exam.title,
    sections: record.sections.map((section) => ({ skill: section.skill, questionCount: section.question_count, durationSeconds: section.duration_seconds, maxScore: section.max_score })),
    groups: record.groups.map((group) => ({
      ref: group.ref,
      skill: group.skill,
      kind: group.kind,
      body: group.body,
      media: mediaOf(group.media),
      instruction: group.instruction ?? '',
      example: group.example ?? null,
      format: group.format === undefined || group.format === null ? null : { optionStyle: group.format.option_style, promptMode: group.format.prompt_mode },
      questions: group.questions.map((question) => ({
        ref: question.ref,
        number: offset + ++overall,
        type: question.type,
        prompt: question.prompt,
        media: mediaOf(question.media),
        points: question.points,
        options: question.options.map((option) => ({ position: option.position, body: option.body, media: mediaOf(option.media) })),
        correct: question.answer?.correct ?? null,
        explanation: question.answer?.explanation ?? '',
        stemBoxes: question.stem_boxes ?? [],
        optionColumns: question.option_columns ?? 1,
      })),
    })),
    version: record.version === undefined ? null : { id: record.version.id, version: record.version.version, publishedAt: record.version.published_at, unpublishedAt: record.version.unpublished_at },
  }
}

export async function reviewDraft(client: SupabaseClient, examId: string): Promise<ExamReview> {
  const { data, error } = await client.rpc('fc_exams_preview_exam', { p_id: examId })
  if (error) throw error
  return reviewOf(data as ReviewRecord)
}

export async function reviewVersion(client: SupabaseClient, versionId: string): Promise<ExamReview | null> {
  const { data, error } = await client.rpc('fc_exams_get_exam_version', { p_version: versionId })
  if (error) throw error
  return data === null ? null : reviewOf(data as ReviewRecord)
}
