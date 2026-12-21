import type { SupabaseClient } from '@supabase/supabase-js'

import { examKindOf, type ExamKind } from '@/shared/lib/exam-kind'

import type { ExamCheck, ExamIssue, ExamItem, ExamSection, ExamStatus } from '../domain/exam-builder'
import type { BlueprintStatus, Skill } from '../domain/exam-structure'

export interface ExamSummary {
  id: string
  code: string
  title: string
  status: ExamStatus
  kind: ExamKind
  formatName: string
  blueprintId: string
  blueprintVersion: number
  groupCount: number
  liveVersion: number | null
  versionCount: number
  updatedAt: string
  deletedAt: string | null
}

export interface ExamVersionSummary {
  id: string
  version: number
  totalQuestions: number
  totalScore: number
  totalSeconds: number
  publishedAt: string
  unpublishedAt: string | null
}

export interface ExamDetail {
  id: string
  code: string
  title: string
  status: ExamStatus
  kind: ExamKind
  blueprint: { id: string; version: number; status: BlueprintStatus; formatName: string }
  vocabularyDeckId: string | null
  check: ExamCheck
  versions: readonly ExamVersionSummary[]
}

type Numeric = number | string

interface ExamSummaryRecord {
  id: string
  code: string
  title: string
  status: ExamStatus
  kind?: string | null
  format_name: string
  blueprint_id: string
  blueprint_version: number
  group_count: Numeric
  live_version: number | null
  version_count: Numeric
  updated_at: string
}

type IssueRecord = { code: string; [key: string]: unknown }

interface ExamDetailRecord {
  exam: { id: string; code: string; title: string; status: ExamStatus; kind?: string | null; vocabulary_deck_id?: string | null }
  blueprint: { id: string; version: number; status: BlueprintStatus; format_name: string }
  check: {
    ready: boolean
    issues: IssueRecord[]
    sections: {
      skill: Skill
      position: number
      question_count: number
      max_score: number
      duration_seconds: number
      actual_count: Numeric
      actual_score: Numeric
    }[]
    items: {
      position: number
      group_id: string
      skill: Skill
      kind: ExamItem['kind']
      excerpt: string
      media_id: string | null
      question_count: number
      score: number
      retired: number
    }[]
    total_seconds: Numeric
  }
  versions: { id: string; version: number; total_questions: number; total_score: number; total_seconds: number; published_at: string; unpublished_at: string | null }[]
}

function issueOf(record: IssueRecord): ExamIssue {
  const { code } = record
  switch (code) {
    case 'media_not_published':
      return { code, mediaId: String(record['media_id']), name: String(record['name']) }
    case 'count_mismatch':
    case 'score_mismatch':
      return { code, skill: record['skill'] as Skill, expected: Number(record['expected']), actual: Number(record['actual']) }
    case 'skill_not_in_blueprint':
    case 'out_of_order':
      return { code, position: Number(record['position']), skill: record['skill'] as Skill }
    case 'empty_group':
    case 'unknown_licence':
      return { code, position: Number(record['position']) }
    case 'blueprint_not_active':
      return { code, status: String(record['status']) }
    case 'answer_missing':
    case 'option_image_missing':
    case 'option_missing':
    case 'prompt_missing':
    case 'question_image_missing':
    case 'question_audio_missing':
      return { code, position: Number(record['position']), number: Number(record['number']) }
    case 'audio_missing':
    case 'passage_missing':
    case 'example_missing':
      return { code, position: Number(record['position']) }
    default:
      return { code: code as 'no_items' | 'writing_section' }
  }
}

function checkOf(record: ExamDetailRecord['check']): ExamCheck {
  return {
    ready: record.ready,
    issues: record.issues.map(issueOf),
    sections: record.sections.map((section): ExamSection => ({
      skill: section.skill,
      position: section.position,
      questionCount: section.question_count,
      maxScore: section.max_score,
      durationSeconds: section.duration_seconds,
      actualCount: Number(section.actual_count),
      actualScore: Number(section.actual_score),
    })),
    items: record.items.map((item): ExamItem => ({
      position: item.position,
      groupId: item.group_id,
      skill: item.skill,
      kind: item.kind,
      excerpt: item.excerpt,
      mediaId: item.media_id,
      questionCount: item.question_count,
      score: item.score,
      retired: item.retired,
    })),
    totalSeconds: Number(record.total_seconds),
  }
}

export async function listExams(client: SupabaseClient): Promise<ExamSummary[]> {
  const { data, error } = await client.rpc('fc_exams_list_exams')
  if (error) throw error
  return (data as ExamSummaryRecord[]).map((record) => ({
    id: record.id,
    code: record.code,
    title: record.title,
    status: record.status,
    kind: examKindOf(record.kind),
    formatName: record.format_name,
    blueprintId: record.blueprint_id,
    blueprintVersion: record.blueprint_version,
    groupCount: Number(record.group_count),
    liveVersion: record.live_version,
    versionCount: Number(record.version_count),
    updatedAt: record.updated_at,
    deletedAt: null,
  }))
}

export async function getExam(client: SupabaseClient, id: string): Promise<ExamDetail | null> {
  const { data, error } = await client.rpc('fc_exams_get_exam', { p_id: id })
  if (error && (error.code === '42501' || error.code === '22023')) return null
  if (error) throw error
  if (data === null) return null
  const record = data as ExamDetailRecord
  return {
    id: record.exam.id,
    code: record.exam.code,
    title: record.exam.title,
    status: record.exam.status,
    kind: examKindOf(record.exam.kind),
    blueprint: { id: record.blueprint.id, version: record.blueprint.version, status: record.blueprint.status, formatName: record.blueprint.format_name },
    vocabularyDeckId: record.exam.vocabulary_deck_id ?? null,
    check: checkOf(record.check),
    versions: record.versions.map((version) => ({
      id: version.id,
      version: version.version,
      totalQuestions: version.total_questions,
      totalScore: version.total_score,
      totalSeconds: version.total_seconds,
      publishedAt: version.published_at,
      unpublishedAt: version.unpublished_at,
    })),
  }
}

export async function setExamVocabulary(client: SupabaseClient, examId: string, deckId: string | null): Promise<void> {
  const { error } = await client.rpc('fc_exams_set_exam_vocabulary', { p_id: examId, p_deck_id: deckId })
  if (error) throw error
}

export async function publishExam(client: SupabaseClient, examId: string): Promise<void> {
  const { error } = await client.rpc('fc_exams_publish_exam', { p_id: examId })
  if (error) throw error
}

export async function reopenExam(client: SupabaseClient, examId: string): Promise<void> {
  const { error } = await client.rpc('fc_exams_reopen_exam', { p_id: examId })
  if (error) throw error
}

export async function unpublishExam(client: SupabaseClient, examId: string): Promise<void> {
  const { error } = await client.rpc('fc_exams_unpublish_exam', { p_id: examId })
  if (error) throw error
}

export async function deleteExam(client: SupabaseClient, examId: string): Promise<void> {
  const { error } = await client.rpc('fc_exams_delete_exam', { p_id: examId })
  if (error) throw error
}

export type { ExamReview, ReviewGroup, ReviewMedia, ReviewQuestion } from './exam-review-admin'
export { reviewDraft, reviewVersion } from './exam-review-admin'
