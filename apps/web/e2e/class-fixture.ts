import type { Page, Route } from '@playwright/test'

// A fake backend for the class RPCs (migration 20261114020000_edu_classes.sql), kept in memory per test: enough for the
// teaching screens to list, create, open, change and remove, without Supabase (backend cut in openSignedIn).

export interface FakeClass {
  id: string
  name: string
  join_code: string
  join_code_enabled: boolean
  archived_at: string | null
  created_at: string
  members: { user_id: string; display_name: string; joined_at: string }[]
  /** Learners see the names of their classmates (E36); off when absent. */
  show_student_list?: boolean
}

export interface ClassBackend {
  classes: FakeClass[]
  /** The capabilities fc_accounts_get_my_capabilities() answers; a teacher by default. */
  capabilities: { scope_kind: 'personal' | 'class'; scope_id: string | null; capability: string }[]
  calls: { name: string; body: Record<string, unknown> }[]
  /** The classes the signed-in user studies in, and their display name (null until the first join asks for it). */
  learning: { id: string; name: string; teacher_name: string | null; joined_at: string; archived_at: null; show_student_list?: boolean }[]
  displayName: string | null
  /** Assignments of the classes, in the shape fc_classes_list_class_assignments answers. */
  assignments: Record<string, unknown>[]
  /** Learners of each assignment, in the shape fc_classes_list_assignment_results answers, by assignment id. */
  results: Record<string, Record<string, unknown>[]>
  /** The signed-in learner's assignments, in the shape fc_classes_list_my_assignments answers. */
  mine: Record<string, unknown>[]
  /** No connection for the class RPCs that need one now (an attempt registration fails as offline). */
  offline: boolean
  /** The teacher's own exams (fc_exams_list_my_exams); §6i.2. Writing one goes through the authoring RPCs (support.ts mockExamBuilder). */
  myExams: Record<string, unknown>[]
  /** The media function answers upload-url with a refusal (the teacher's quota is full) while this is set. */
  quotaFull: boolean
  /** Invite links of the classes (fc_classes_list_class_invite_links shape); fc_classes_join_class_by_token answers by token: see `tokens`. */
  invites: Record<string, unknown>[]
  /** What fc_classes_join_class_by_token answers for a token: a class id to join, or 'full' / 'gone'. */
  tokens: Record<string, string>
}

export function classBackend(classes: FakeClass[] = [], teacher = true): ClassBackend {
  return {
    classes,
    capabilities: teacher ? [{ scope_kind: 'personal', scope_id: null, capability: 'class.create' }] : [],
    calls: [],
    learning: [],
    displayName: null,
    assignments: [],
    results: {},
    mine: [],
    offline: false,
    myExams: [],
    quotaFull: false,
    invites: [],
    tokens: {},
  }
}

export const sampleClass = (overrides: Partial<FakeClass> = {}): FakeClass => ({
  id: 'c1',
  name: 'TOPIK I — lớp sáng thứ Bảy, cơ sở Cầu Giấy',
  join_code: 'K7MQ2XPA',
  join_code_enabled: true,
  archived_at: null,
  created_at: '2026-11-01T00:00:00Z',
  members: [
    { user_id: 'u1', display_name: 'Nguyễn Thị Lan', joined_at: '2026-11-12T08:00:00Z' },
    { user_id: 'u2', display_name: 'Trần Hoàng Phương Thảo Nguyên', joined_at: '2026-11-13T08:00:00Z' },
  ],
  ...overrides,
})

const payload = (item: FakeClass) => ({
  id: item.id,
  name: item.name,
  join_code: item.join_code,
  join_code_enabled: item.join_code_enabled,
  archived_at: item.archived_at,
  created_at: item.created_at,
  student_count: item.members.length,
  show_student_list: item.show_student_list ?? false,
})

/** Answers the class RPCs from `backend`; pass it as `mocks` of openSignedIn so the first render already has them. */
export function mockClassBackend(backend: ClassBackend) {
  return async (page: Page) => {
    // The media function (personal uploads, BE-013/BE-014) and the signed PUT to R2.
    await page.route(/r2\.example\//, (route) => route.fulfill({ status: 200, body: '' }))
    await page.route(/supabase\.co\/functions\/v1\/media/, async (route: Route) => {
      const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>
      backend.calls.push({ name: `media:${String(body.action)}`, body })
      if (body.action === 'upload-url') {
        if (backend.quotaFull) return route.fulfill({ status: 409, json: { error: { code: 'quota_exceeded', message: 'full', sqlstate: '53100' } } })
        return route.fulfill({ json: { uploadId: 'm9', kind: 'audio', upload: { url: 'https://r2.example/uploads/m9', method: 'PUT', headers: { 'Content-Type': String(body.mimeType) }, expiresAt: '2026-11-14T00:05:00Z' } } })
      }
      if (body.action === 'complete-upload') return route.fulfill({ json: { assetId: 'm9' } })
      return route.fulfill({ status: 400, json: { error: { code: 'invalid_request', message: 'unknown' } } })
    })
    await page.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, async (route: Route) => {
      const name = /rpc\/(\w+)/.exec(route.request().url())?.[1] ?? ''
      const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>
      backend.calls.push({ name, body })
      const find = () => backend.classes.find((item) => item.id === body.p_class)
      const answer = (json: unknown) => route.fulfill({ json })
      switch (name) {
        case 'fc_accounts_get_my_capabilities':
          return answer(backend.capabilities)
        case 'fc_classes_list_my_teaching_classes':
          return answer(backend.classes.map(payload))
        case 'fc_classes_create_class': {
          const created = sampleClass({ id: `c${backend.classes.length + 1}`, name: String(body.p_name), join_code: 'NEWC0DE2', members: [] })
          backend.classes.unshift(created)
          return answer(payload(created))
        }
        case 'fc_classes_get_class': {
          const item = find()
          return item === undefined ? route.fulfill({ status: 403, json: { code: '42501', message: 'not allowed' } }) : answer({ ...payload(item), can_manage: true })
        }
        case 'fc_classes_list_class_members':
          return answer(find()?.members ?? [])
        case 'fc_classes_remove_class_member': {
          const item = find()
          if (item !== undefined) item.members = item.members.filter((member) => member.user_id !== body.p_user)
          return answer(null)
        }
        case 'fc_classes_rotate_class_join_code': {
          const item = find()
          if (item !== undefined) Object.assign(item, { join_code: 'R0TATED2', join_code_enabled: true })
          return answer(item === undefined ? null : payload(item))
        }
        case 'fc_classes_set_class_archived': {
          const item = find()
          if (item !== undefined) item.archived_at = body.p_archived === true ? '2026-11-14T00:00:00Z' : null
          return answer(item === undefined ? null : payload(item))
        }
        case 'fc_classes_list_class_assignments':
          return answer(backend.assignments.filter((item) => item.class_id === body.p_class))
        case 'fc_classes_create_class_assignment': {
          const item = find()
          const settings = (body.p_settings ?? {}) as Record<string, unknown>
          const mock = body.p_mode === 'mock'
          const targets = Array.isArray(settings.targets) ? (settings.targets as string[]) : null
          const created = {
            id: `a${backend.assignments.length + 1}`, class_id: body.p_class, version_id: body.p_version, exam_id: 'e1', exam_title: 'Đề mô phỏng TOPIK I số 2',
            mode: body.p_mode, scope: targets === null ? 'class' : 'targets', target_user_ids: targets ?? [], opens_at: settings.opens_at ?? null, due_at: settings.due_at ?? null,
            max_attempts: 'max_attempts' in settings ? settings.max_attempts : mock ? 1 : null, grading_policy: settings.grading_policy ?? (mock ? 'first' : 'highest'),
            grading_policy_changed_at: null, created_at: '2026-11-14T00:00:00Z', revoked_at: null, version_unpublished_at: null, status: 'open',
            assigned_count: targets?.length ?? item?.members.length ?? 0, done_count: 0, pending_count: 0,
          }
          backend.assignments.unshift(created)
          return answer(created)
        }
        case 'fc_classes_set_class_assignment_targets': {
          const item = backend.assignments.find((candidate) => candidate.id === body.p_assignment)
          if (item === undefined) return route.fulfill({ status: 403, json: { code: '42501', message: 'not your class' } })
          Object.assign(item, { target_user_ids: body.p_users, assigned_count: (body.p_users as string[]).length })
          return answer(item)
        }
        case 'fc_classes_create_class_invite_link': {
          const created = {
            id: `i${backend.invites.length + 1}`, class_id: body.p_class, expires_at: '2099-11-21T00:00:00Z', max_uses: body.p_max_uses ?? null, used_count: 0,
            revoked_at: null, created_at: '2026-11-15T00:00:00Z',
          }
          backend.invites.unshift(created)
          return answer({ ...created, token: `tok${backend.invites.length}` })
        }
        case 'fc_classes_list_class_invite_links':
          return answer(backend.invites.filter((item) => item.class_id === body.p_class))
        case 'fc_classes_revoke_class_invite': {
          const item = backend.invites.find((candidate) => candidate.id === body.p_invite)
          if (item !== undefined) item.revoked_at = '2026-11-15T01:00:00Z'
          return answer(null)
        }
        case 'fc_classes_join_class_by_token': {
          if (backend.displayName === null) return route.fulfill({ status: 400, json: { code: '23502', message: 'set a display name before joining a class' } })
          const target = backend.tokens[String(body.p_token)]
          if (target === 'full') return route.fulfill({ status: 400, json: { code: '53400', message: 'this invite link is full' } })
          const item = backend.classes.find((candidate) => candidate.id === target)
          if (item === undefined) return route.fulfill({ status: 404, json: { code: 'P0002', message: 'no class with this link' } })
          const already = backend.learning.some((entry) => entry.id === item.id)
          if (!already) backend.learning.push({ id: item.id, name: item.name, teacher_name: 'Cô An', joined_at: '2026-11-15T00:00:00Z', archived_at: null })
          return answer({ id: item.id, name: item.name, already_member: already })
        }
        case 'fc_classes_set_class_show_student_list': {
          const item = find()
          if (item !== undefined) item.show_student_list = body.p_show === true
          return answer(item === undefined ? null : payload(item))
        }
        case 'fc_classes_list_class_roster': {
          const item = find()
          const learning = backend.learning.find((entry) => entry.id === body.p_class)
          if (learning !== undefined && learning.show_student_list !== true) return route.fulfill({ status: 403, json: { code: '42501', message: 'the class list is not shown' } })
          return answer((item?.members ?? []).map((member) => ({ user_id: member.user_id, display_name: member.display_name })))
        }
        case 'fc_classes_list_my_assignments':
          return answer(backend.mine)
        case 'fc_classes_register_assignment_attempt':
          if (backend.offline) return route.abort('internetdisconnected')
          return answer({ attempt_id: body.p_attempt, assignment_id: body.p_assignment, registered_at: new Date().toISOString(), note: null })
        case 'fc_classes_list_assignment_results': {
          const item = backend.assignments.find((candidate) => candidate.id === body.p_assignment)
          if (item === undefined) return route.fulfill({ status: 403, json: { code: '42501', message: 'not your class' } })
          return answer({ assignment: item, learners: backend.results[String(item.id)] ?? [] })
        }
        case 'fc_exams_decide_pending_attempt': {
          for (const learners of Object.values(backend.results)) {
            for (const learner of learners) {
              const attempts = learner.attempts as Record<string, unknown>[]
              const attempt = attempts.find((candidate) => candidate.id === body.p_attempt)
              if (attempt === undefined) continue
              attempt.assignment_status = body.p_decision === 'count' ? 'counted' : 'personal'
              learner.pending_count = 0
              learner.counted_count = body.p_decision === 'count' ? 1 : 0
              learner.status = body.p_decision === 'count' ? 'done' : 'not_started'
              learner.score = body.p_decision === 'count' ? { attempt_id: attempt.id, total_score: attempt.total_score, max_score: attempt.max_score, level: attempt.level, skill: null, late: false } : null
              return answer({ id: attempt.id, assignment_status: attempt.assignment_status, assignment_note: null })
            }
          }
          return route.fulfill({ status: 404, json: { code: 'P0002', message: 'no attempt' } })
        }
        case 'fc_exams_list_formats':
          return answer([{ id: 'f1', code: 'topik-i', delivery: 'pbt', name: 'TOPIK I', skills: ['listening', 'reading'], level_min: 1, level_max: 2, exam_count: 1 }])
        case 'fc_exams_list_published_exams':
          return answer([{
            exam_id: 'e1', version_id: 'v2', version: 1, code: 'topik-i-2', title: 'Đề mô phỏng TOPIK I số 2', published_at: '2026-11-11T00:00:00Z',
            sections: [
              { skill: 'listening', position: 1, question_count: 30, duration_seconds: 2400, max_score: 100 },
              { skill: 'reading', position: 2, question_count: 40, duration_seconds: 3600, max_score: 100 },
            ],
            features: { explanations: true, transcripts: true, vocabulary_deck_id: null }, question_count: 70, my_attempts: 0, my_best_score: null, my_best_max: null,
            my_open_attempts: 0, total: 1,
          }])
        case 'fc_classes_list_my_classes':
          return answer(backend.learning)
        case 'fc_accounts_get_my_profile':
          return answer(backend.displayName === null ? null : { display_name: backend.displayName })
        case 'fc_accounts_set_my_display_name':
          backend.displayName = String(body.p_name).trim()
          return answer({ display_name: backend.displayName })
        case 'fc_classes_join_class_by_code': {
          const item = backend.classes.find((candidate) => candidate.join_code === body.p_code && candidate.join_code_enabled && candidate.archived_at === null)
          if (item === undefined) return route.fulfill({ status: 404, json: { code: 'P0002', message: 'no class for this code' } })
          const already = backend.learning.some((entry) => entry.id === item.id)
          if (!already) backend.learning.push({ id: item.id, name: item.name, teacher_name: 'Cô An', joined_at: '2026-11-14T00:00:00Z', archived_at: null })
          return answer({ id: item.id, name: item.name, already_member: already })
        }
        case 'fc_exams_list_my_exams':
          return answer(backend.myExams)
        case 'fc_classes_leave_class':
          backend.learning = backend.learning.filter((entry) => entry.id !== body.p_class)
          return answer(null)
        default:
          return route.fallback()
      }
    })
  }
}

/** A teacher's draft exam as fc_exams_list_my_exams lists it. */
export const sampleMyExam = (overrides: Record<string, unknown> = {}) => ({
  id: 'e9', code: 'de-thu-3', title: 'Đề thử TOPIK I số 3 — đọc hiểu nâng cao cho lớp thứ Bảy', status: 'draft', archived_at: null, format_name: 'TOPIK I',
  question_count: 34, total_questions: 40, ...overrides,
})

/** An assignment of class c1 with one learner done and one attempt waiting for review, for the results screens. */
export function withResults(backend: ClassBackend): ClassBackend {
  const assignment = {
    id: 'a1', class_id: 'c1', version_id: 'v1', exam_id: 'e1', exam_title: 'Đề mô phỏng TOPIK I số 1', mode: 'mock', opens_at: null, due_at: null, max_attempts: 1,
    grading_policy: 'first', grading_policy_changed_at: null, created_at: '2026-11-14T00:00:00Z', revoked_at: null, version_unpublished_at: null, status: 'open',
    assigned_count: 2, done_count: 1, pending_count: 1,
  }
  const attempt = (id: string, status: string, score: number) => ({
    id, assignment_status: status, assignment_note: status === 'pending_verification' ? 'revoked' : null, status: 'submitted', skill: null,
    received_at: '2026-11-18T05:40:00Z', submitted_at: '2026-11-18T05:30:00Z', late: false, total_score: score, max_score: 200, level: 2,
  })
  backend.assignments.push(assignment)
  backend.results.a1 = [
    { user_id: 'u1', display_name: 'Nguyễn Thị Lan', in_class: true, status: 'pending', score: null, counted_count: 0, pending_count: 1, attempts: [attempt('x1', 'pending_verification', 138)] },
    { user_id: 'u2', display_name: '김민지', in_class: true, status: 'done', score: { attempt_id: 'x2', total_score: 142, max_score: 200, level: 2, skill: null, late: false }, counted_count: 1, pending_count: 0, attempts: [attempt('x2', 'counted', 142)] },
  ]
  return backend
}
