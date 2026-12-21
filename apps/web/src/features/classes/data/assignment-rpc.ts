import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { callClassRpc } from './class-rpc'

const modeSchema = z.enum(['practice', 'mock'])
const policySchema = z.enum(['first', 'highest', 'latest'])
const assignmentStatusSchema = z.enum(['open', 'scheduled', 'overdue', 'closed', 'revoked'])

const teacherAssignmentSchema = z.object({
  id: z.string(),
  class_id: z.string(),
  version_id: z.string(),
  exam_id: z.string(),
  exam_title: z.string().nullable(),
  mode: modeSchema,
  scope: z.enum(['class', 'targets']).optional(),
  target_user_ids: z.array(z.string()).optional(),
  opens_at: z.string().nullable(),
  due_at: z.string().nullable(),
  max_attempts: z.number().nullable(),
  grading_policy: policySchema,
  grading_policy_changed_at: z.string().nullable().optional(),
  created_at: z.string(),
  revoked_at: z.string().nullable(),
  version_unpublished_at: z.string().nullable(),
  status: assignmentStatusSchema,
  assigned_count: z.coerce.number().optional(),
  done_count: z.coerce.number().optional(),
  pending_count: z.coerce.number().optional(),
})

const scoreSchema = z.object({ attempt_id: z.string(), total_score: z.number(), max_score: z.number(), level: z.number().nullable(), skill: z.string().nullable() })

const myAssignmentSchema = z.object({
  id: z.string(),
  class_id: z.string(),
  class_name: z.string(),
  exam_id: z.string(),
  exam_title: z.string().nullable(),
  version_id: z.string(),
  mode: modeSchema,
  opens_at: z.string().nullable(),
  due_at: z.string().nullable(),
  max_attempts: z.number().nullable(),
  grading_policy: policySchema,
  status: assignmentStatusSchema,
  counted_attempts: z.coerce.number().optional(),
  attempts_left: z.number().nullable().optional(),
  score: scoreSchema.nullable().optional(),
})

const attemptOutcomeSchema = z.enum(['counted', 'personal', 'pending_verification'])

const resultAttemptSchema = z.object({
  id: z.string(),
  assignment_status: attemptOutcomeSchema,
  assignment_note: z.string().nullable(),
  status: z.string(),
  skill: z.string().nullable(),
  received_at: z.string().nullable(),
  submitted_at: z.string().nullable(),
  late: z.boolean(),
  total_score: z.number().nullable(),
  max_score: z.number().nullable(),
  level: z.number().nullable(),
})

const resultsSchema = z.object({
  assignment: teacherAssignmentSchema,
  learners: z.array(
    z.object({
      user_id: z.string(),
      display_name: z.string().nullable(),
      in_class: z.boolean(),
      status: z.enum(['done', 'in_progress', 'pending', 'not_started']),
      score: z
        .object({ attempt_id: z.string(), total_score: z.number(), max_score: z.number(), level: z.number().nullable(), skill: z.string().nullable(), late: z.boolean() })
        .nullable(),
      counted_count: z.coerce.number(),
      pending_count: z.coerce.number(),
      attempts: z.array(resultAttemptSchema),
    }),
  ),
})

const registrationSchema = z.object({ attempt_id: z.string(), assignment_id: z.string(), registered_at: z.string(), note: z.string().nullable() })
const decisionSchema = z.object({ id: z.string(), assignment_status: attemptOutcomeSchema, assignment_note: z.string().nullable() })

export type AssignmentMode = z.infer<typeof modeSchema>
export type GradingPolicy = z.infer<typeof policySchema>
export type AssignmentStatus = z.infer<typeof assignmentStatusSchema>
export type AttemptOutcome = z.infer<typeof attemptOutcomeSchema>

interface AssignmentBase {
  id: string
  classId: string
  versionId: string
  examId: string
  examTitle: string | null
  mode: AssignmentMode
  opensAt: string | null
  dueAt: string | null
  maxAttempts: number | null
  gradingPolicy: GradingPolicy
  status: AssignmentStatus
}

export interface ClassAssignment extends AssignmentBase {
  scope: 'class' | 'targets'
  targetUserIds: string[]
  createdAt: string
  revokedAt: string | null
  gradingPolicyChangedAt: string | null
  versionUnpublishedAt: string | null
  assignedCount: number
  doneCount: number
  pendingCount: number
}

export interface MyAssignment extends AssignmentBase {
  className: string
  countedAttempts: number
  attemptsLeft: number | null
  score: AssignmentScore | null
}

export interface AssignmentScore {
  attemptId: string
  totalScore: number
  maxScore: number
  level: number | null
  skill: string | null
}

export interface ResultAttempt {
  id: string
  outcome: AttemptOutcome
  note: string | null
  status: string
  skill: string | null
  receivedAt: string | null
  submittedAt: string | null
  late: boolean
  totalScore: number | null
  maxScore: number | null
  level: number | null
}

export interface LearnerResult {
  userId: string
  displayName: string | null
  inClass: boolean
  status: 'done' | 'in_progress' | 'pending' | 'not_started'
  score: { attemptId: string; totalScore: number; maxScore: number; level: number | null; skill: string | null; late: boolean } | null
  countedCount: number
  pendingCount: number
  attempts: ResultAttempt[]
}

export interface AssignmentResults {
  assignment: ClassAssignment
  learners: LearnerResult[]
}

export interface AssignmentSettings {
  opensAt?: string | null
  dueAt?: string | null
  maxAttempts?: number | null
  gradingPolicy?: GradingPolicy
  targets?: readonly string[]
}

const base = (record: z.infer<typeof myAssignmentSchema> | z.infer<typeof teacherAssignmentSchema>): AssignmentBase => ({
  id: record.id,
  classId: record.class_id,
  versionId: record.version_id,
  examId: record.exam_id,
  examTitle: record.exam_title,
  mode: record.mode,
  opensAt: record.opens_at,
  dueAt: record.due_at,
  maxAttempts: record.max_attempts,
  gradingPolicy: record.grading_policy,
  status: record.status,
})

const toClassAssignment = (record: z.infer<typeof teacherAssignmentSchema>): ClassAssignment => ({
  ...base(record),
  scope: record.scope ?? 'class',
  targetUserIds: record.target_user_ids ?? [],
  createdAt: record.created_at,
  revokedAt: record.revoked_at,
  gradingPolicyChangedAt: record.grading_policy_changed_at ?? null,
  versionUnpublishedAt: record.version_unpublished_at,
  assignedCount: record.assigned_count ?? 0,
  doneCount: record.done_count ?? 0,
  pendingCount: record.pending_count ?? 0,
})

function settingsPayload(settings: AssignmentSettings): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  if (settings.opensAt !== undefined) payload.opens_at = settings.opensAt
  if (settings.dueAt !== undefined) payload.due_at = settings.dueAt
  if (settings.maxAttempts !== undefined) payload.max_attempts = settings.maxAttempts
  if (settings.gradingPolicy !== undefined) payload.grading_policy = settings.gradingPolicy
  if (settings.targets !== undefined) {
    payload.scope = 'targets'
    payload.targets = [...settings.targets]
  }
  return payload
}

export async function createClassAssignment(client: SupabaseClient, classId: string, versionId: string, mode: AssignmentMode, settings: AssignmentSettings = {}): Promise<ClassAssignment> {
  return toClassAssignment(
    await callClassRpc(client, 'fc_classes_create_class_assignment', { p_class: classId, p_version: versionId, p_mode: mode, p_settings: settingsPayload(settings) }, teacherAssignmentSchema),
  )
}

export async function listClassAssignments(client: SupabaseClient, classId: string): Promise<ClassAssignment[]> {
  return (await callClassRpc(client, 'fc_classes_list_class_assignments', { p_class: classId }, z.array(teacherAssignmentSchema))).map(toClassAssignment)
}

export async function revokeClassAssignment(client: SupabaseClient, assignmentId: string): Promise<ClassAssignment> {
  return toClassAssignment(await callClassRpc(client, 'fc_classes_revoke_class_assignment', { p_assignment: assignmentId }, teacherAssignmentSchema))
}

export async function setAssignmentTargets(client: SupabaseClient, assignmentId: string, userIds: readonly string[]): Promise<ClassAssignment> {
  return toClassAssignment(await callClassRpc(client, 'fc_classes_set_class_assignment_targets', { p_assignment: assignmentId, p_users: [...userIds] }, teacherAssignmentSchema))
}

export async function setAssignmentGradingPolicy(client: SupabaseClient, assignmentId: string, policy: GradingPolicy): Promise<ClassAssignment> {
  return toClassAssignment(await callClassRpc(client, 'fc_classes_set_assignment_grading_policy', { p_assignment: assignmentId, p_policy: policy }, teacherAssignmentSchema))
}

export async function listMyAssignments(client: SupabaseClient): Promise<MyAssignment[]> {
  return (await callClassRpc(client, 'fc_classes_list_my_assignments', undefined, z.array(myAssignmentSchema))).map((record) => ({
    ...base(record),
    className: record.class_name,
    countedAttempts: record.counted_attempts ?? 0,
    attemptsLeft: record.attempts_left ?? (record.max_attempts === null ? null : record.max_attempts - (record.counted_attempts ?? 0)),
    score:
      record.score === null || record.score === undefined
        ? null
        : { attemptId: record.score.attempt_id, totalScore: record.score.total_score, maxScore: record.score.max_score, level: record.score.level, skill: record.score.skill },
  }))
}

export async function listAssignmentResults(client: SupabaseClient, assignmentId: string): Promise<AssignmentResults> {
  const record = await callClassRpc(client, 'fc_classes_list_assignment_results', { p_assignment: assignmentId }, resultsSchema)
  return {
    assignment: toClassAssignment(record.assignment),
    learners: record.learners.map((learner) => ({
      userId: learner.user_id,
      displayName: learner.display_name,
      inClass: learner.in_class,
      status: learner.status,
      score:
        learner.score === null
          ? null
          : {
              attemptId: learner.score.attempt_id,
              totalScore: learner.score.total_score,
              maxScore: learner.score.max_score,
              level: learner.score.level,
              skill: learner.score.skill,
              late: learner.score.late,
            },
      countedCount: learner.counted_count,
      pendingCount: learner.pending_count,
      attempts: learner.attempts.map((attempt) => ({
        id: attempt.id,
        outcome: attempt.assignment_status,
        note: attempt.assignment_note,
        status: attempt.status,
        skill: attempt.skill,
        receivedAt: attempt.received_at,
        submittedAt: attempt.submitted_at,
        late: attempt.late,
        totalScore: attempt.total_score,
        maxScore: attempt.max_score,
        level: attempt.level,
      })),
    })),
  }
}

export async function registerAssignmentAttempt(client: SupabaseClient, attemptId: string, assignmentId: string): Promise<{ registeredAt: string; note: string | null }> {
  const record = await callClassRpc(client, 'fc_classes_register_assignment_attempt', { p_attempt: attemptId, p_assignment: assignmentId }, registrationSchema)
  return { registeredAt: record.registered_at, note: record.note }
}

export async function decidePendingAttempt(client: SupabaseClient, attemptId: string, decision: 'count' | 'personal', note?: string): Promise<{ outcome: AttemptOutcome; note: string | null }> {
  const record = await callClassRpc(client, 'fc_exams_decide_pending_attempt', { p_attempt: attemptId, p_decision: decision, p_note: note ?? null }, decisionSchema)
  return { outcome: record.assignment_status, note: record.assignment_note }
}
