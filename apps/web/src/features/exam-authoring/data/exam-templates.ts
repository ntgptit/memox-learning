import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import type { ManagedTemplate, TemplateFrame, TemplateGroupInfo, TemplateStructure } from '../domain/exam-templates'
import type { SectionGroupInput } from '../domain/section-templates'
import { listFramesManage } from './exam-frames-admin'

const count = z.union([z.number(), z.string()]).transform(Number)
const skill = z.enum(['listening', 'reading'])

const frameSchema = z.array(
  z.object({
    blueprint_id: z.string(),
    edition: z.string().nullable().optional(),
    type_code: z.string(),
    type_name: z.string(),
    level_code: z.string(),
    level_name: z.string(),
    delivery: z.string(),
    skill,
    question_count: count,
    duration_seconds: count,
    max_score: count,
    group_count: count,
  }),
)

const groupBase = {
  id: z.string(),
  label: z.string(),
  first_question: count,
  question_count: count,
}

const groupSchema = z.array(z.object(groupBase))

const managedSchema = z.array(
  z.object({
    ...groupBase,
    instruction: z.string(),
    has_passage: z.boolean(),
    has_passage_image: z.boolean(),
    has_transcript: z.boolean(),
    question_content: z.enum(['text', 'image']),
    option_kind: z.enum(['text', 'image', 'image_text']),
    option_columns: count.pipe(z.union([z.literal(1), z.literal(2), z.literal(4)])),
    prompt_mode: z.enum(['shown', 'hidden']),
    skill,
    used_by: count,
    consistent: z.boolean(),
  }),
)

async function call<T>(client: SupabaseClient, name: string, args: Record<string, unknown> | undefined, schema: z.ZodType<T>): Promise<T> {
  const { data, error } = await client.rpc(name, args)
  if (error) throw error
  return schema.parse(data)
}

export async function listTemplateFrames(client: SupabaseClient): Promise<TemplateFrame[]> {
  return (await call(client, 'fc_exams_list_template_frames', undefined, frameSchema)).map((row) => ({
    blueprintId: row.blueprint_id,
    edition: row.edition ?? null,
    typeCode: row.type_code,
    typeName: row.type_name,
    levelCode: row.level_code,
    levelName: row.level_name,
    delivery: row.delivery,
    skill: row.skill,
    questionCount: row.question_count,
    durationSeconds: row.duration_seconds,
    maxScore: row.max_score,
    groupCount: row.group_count,
  }))
}

export async function listGroupTemplates(client: SupabaseClient, blueprintId: string): Promise<TemplateGroupInfo[]> {
  return (await call(client, 'fc_exams_list_group_templates', { p_blueprint_id: blueprintId }, groupSchema)).map((row) => ({
    id: row.id,
    label: row.label,
    firstQuestion: row.first_question,
    questionCount: row.question_count,
  }))
}

export async function listManagedTemplates(client: SupabaseClient, blueprintId: string): Promise<ManagedTemplate[]> {
  return (await call(client, 'fc_exams_list_group_templates_manage', { p_blueprint_id: blueprintId }, managedSchema)).map((row) => ({
    id: row.id,
    label: row.label,
    firstQuestion: row.first_question,
    questionCount: row.question_count,
    instruction: row.instruction,
    hasPassage: row.has_passage,
    hasPassageImage: row.has_passage_image,
    hasTranscript: row.has_transcript,
    questionContent: row.question_content,
    optionKind: row.option_kind,
    optionColumns: row.option_columns,
    promptMode: row.prompt_mode,
    skill: row.skill,
    usedBy: row.used_by,
    consistent: row.consistent,
  }))
}

export async function updateTemplateText(client: SupabaseClient, id: string, label: string, instruction: string): Promise<number> {
  return call(client, 'fc_exams_update_group_template_text', { p_id: id, p_label: label.trim(), p_instruction: instruction }, count)
}

export async function saveTemplateAsNew(client: SupabaseClient, id: string, structure: TemplateStructure): Promise<string> {
  return call(
    client,
    'fc_exams_save_group_template_as_new',
    { p_id: id, p_group: { label: structure.label.trim(), question_count: structure.questionCount, has_passage: structure.hasPassage, question_content: structure.questionContent } },
    z.string(),
  )
}

export async function listManagedFrames(client: SupabaseClient): Promise<TemplateFrame[]> {
  return (await listFramesManage(client))
    .filter((frame) => frame.status !== 'retired')
    .map((frame) => ({
      blueprintId: frame.id,
      edition: frame.edition,
      typeCode: '',
      typeName: frame.typeName ?? '',
      levelCode: frame.formatCode,
      levelName: frame.levelName ?? frame.formatName,
      delivery: frame.delivery,
      skill: frame.skill,
      questionCount: frame.questionCount,
      durationSeconds: frame.durationSeconds,
      maxScore: frame.maxScore,
      groupCount: frame.groupCount,
      status: frame.status === 'draft' ? 'draft' : 'active',
      version: frame.version,
      sectionId: frame.sectionId,
    }))
}

export async function saveSectionTemplates(client: SupabaseClient, sectionId: string, groups: readonly SectionGroupInput[]): Promise<number> {
  const payload = groups.map((group) => ({
    ...(group.id === null ? {} : { id: group.id }),
    label: group.label,
    question_count: group.questionCount,
    has_passage: group.hasPassage,
    question_content: group.questionContent,
  }))
  return call(client, 'fc_exams_save_section_templates', { p_section: sectionId, p_groups: payload }, count)
}
