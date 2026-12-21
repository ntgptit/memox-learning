// Fake answers of the server RPCs behind the class screens (S34 Lớp học, S35 a class, S36 join by link; S46–S48 the teacher's classes), for
// `verify:screen --rpc classes`: the backend is cut there, and these screens read the server only (BUSINESS_RULES §6i), not the local database a
// seed fills. Data only, in the shape the app's parsers read (features/classes/data/class-rpc.ts, assignment-rpc.ts, invite-rpc.ts); the sample
// is the concept's (docs/process/ui-exemplars/client S34–S36, S46–S48) and the SP suite's (tools/sp/lib.mjs). No number here is a rule of the app.

/** The learner's first class (S35 opens it) and the class the teacher opens (S47, S48). */
export const CLASS_ID = '00000000-0000-4000-8000-0000000c1001'
const CLASS_2 = '00000000-0000-4000-8000-0000000c1002'
export const TEACH_CLASS_ID = '00000000-0000-4000-8000-0000000c2001'
const TEACH_CLASS_2 = '00000000-0000-4000-8000-0000000c2002'
export const ASSIGNMENT_ID = '00000000-0000-4000-8000-0000000a3001'
const LEARNER_ID = '00000000-0000-4000-8000-000000000001'

const LEARNING = [
  { id: CLASS_ID, name: 'Lớp Sơ cấp 2A', teacher_name: 'Cô Lan', joined_at: '2026-11-01T17:00:00Z', archived_at: null, show_student_list: true, illustration_key: 5 },
  { id: CLASS_2, name: 'Luyện thi TOPIK II tối thứ Ba', teacher_name: 'Thầy Minh', joined_at: '2026-11-13T00:00:00Z', archived_at: null, show_student_list: false },
]

// Dates around the pinned clock of a run (2026-12-09, Asia/Ho_Chi_Minh): one due tonight, one on Friday, one not open until the 14th.
const mine = { version_id: 'v1', grading_policy: 'first', counted_attempts: 0, score: null }
const MINE = [
  { ...mine, id: 'a1', class_id: CLASS_ID, class_name: 'Lớp Sơ cấp 2A', exam_id: 'e1', exam_title: 'Đề luyện tập 05, phần Đọc', mode: 'practice', opens_at: null, due_at: '2026-12-09T14:00:00Z', max_attempts: 2, status: 'open', attempts_left: 2 },
  { ...mine, id: 'a2', class_id: CLASS_2, class_name: 'Luyện thi TOPIK II tối thứ Ba', exam_id: 'e2', exam_title: 'Thi thử TOPIK II kỳ 96', mode: 'mock', opens_at: null, due_at: '2026-12-11T14:00:00Z', max_attempts: 1, status: 'open', attempts_left: 1 },
  { ...mine, id: 'a3', class_id: CLASS_ID, class_name: 'Lớp Sơ cấp 2A', exam_id: 'e3', exam_title: 'Đề luyện tập 06, phần Nghe', mode: 'practice', opens_at: '2026-12-14T01:00:00Z', due_at: '2026-12-16T14:00:00Z', max_attempts: 2, status: 'scheduled', attempts_left: 2 },
  { ...mine, id: 'a4', class_id: CLASS_ID, class_name: 'Lớp Sơ cấp 2A', exam_id: 'e4', exam_title: 'Thi thử Đọc, tuần 2', mode: 'practice', opens_at: null, due_at: '2026-12-05T14:00:00Z', max_attempts: 3, status: 'open', counted_attempts: 2, attempts_left: 1 },
  { ...mine, id: 'a5', class_id: CLASS_ID, class_name: 'Lớp Sơ cấp 2A', exam_id: 'e5', exam_title: 'Đề luyện tập 04, phần Nghe', mode: 'practice', opens_at: null, due_at: '2026-12-03T14:00:00Z', max_attempts: 1, status: 'open', counted_attempts: 1, attempts_left: 0, score: { attempt_id: 'x', total_score: 29, max_score: 30, level: null, skill: 'listening' } },
]

const MATES = ['Hà', 'Tuấn', 'Nam', 'Quân', 'Linh', 'Phúc', 'Khoa', 'Mai', 'Bình', 'Dũng', 'An', 'Vy', 'Trang', 'Sơn', 'Maya', 'Lộc', 'Hải', 'Yến'].map((display_name) => ({
  user_id: display_name === 'Maya' ? LEARNER_ID : `m-${display_name}`,
  display_name,
}))

// The teacher's classes (S46): two running (one with its code off), one archived.
const teaching = { join_code_enabled: true, archived_at: null, created_at: '2026-10-01T00:00:00Z', show_student_list: true, can_manage: true, org_id: null, org_name: null, illustration_key: null }
const TEACHING = [
  { ...teaching, id: TEACH_CLASS_ID, name: 'Lớp Sơ cấp 2A', join_code: 'K7Q2M9XA', student_count: 18, illustration_key: 5 },
  { ...teaching, id: TEACH_CLASS_2, name: 'Luyện thi TOPIK II tối thứ Ba', join_code: 'T3XQ8PLM', join_code_enabled: false, student_count: 24 },
  { ...teaching, id: '00000000-0000-4000-8000-0000000c2003', name: 'Lớp Sơ cấp 1B', join_code: 'P3HD8WQR', student_count: 12 },
  { ...teaching, id: '00000000-0000-4000-8000-0000000c2004', name: 'Lớp hè 2025', join_code: 'H25A9QWE', archived_at: '2025-09-01T00:00:00Z', student_count: 9 },
]

// One class of the teacher (S47, S48): its learners (display names only), assignments and invite links.
const MEMBERS = ['Hà Linh', 'Tuấn', 'Ngọc', 'Quang', 'Maya', 'Bình', 'An', 'Vy', 'Trang', 'Sơn', 'Lộc', 'Hải', 'Yến', 'Khoa', 'Mai', 'Dũng', 'Phúc', 'Nam'].map((display_name, index) => ({
  user_id: `00000000-0000-4000-8000-0000000d${String(index).padStart(4, '0')}`,
  display_name,
  joined_at: `2026-11-0${(index % 8) + 1}T03:00:00Z`,
}))
const given = { class_id: TEACH_CLASS_ID, version_id: 'v1', exam_id: 'e1', mode: 'practice', scope: 'class', target_user_ids: [], opens_at: null, max_attempts: null, grading_policy: 'highest', grading_policy_changed_at: null, created_at: '2026-12-01T00:00:00Z', revoked_at: null, version_unpublished_at: null, assigned_count: 18 }
const CLASS_ASSIGNMENTS = [
  { ...given, id: ASSIGNMENT_ID, exam_title: 'Đề luyện tập 05, phần Đọc', due_at: '2026-12-09T14:00:00Z', status: 'open', done_count: 12, pending_count: 1 },
  { ...given, id: '00000000-0000-4000-8000-0000000a3002', exam_title: 'Thi thử Đọc, tuần 2', mode: 'mock', grading_policy: 'first', max_attempts: 1, due_at: '2026-12-05T14:00:00Z', status: 'overdue', done_count: 17, pending_count: 0 },
  { ...given, id: '00000000-0000-4000-8000-0000000a3003', exam_title: 'Đề luyện tập 06, phần Nghe', opens_at: '2026-12-14T01:00:00Z', due_at: '2026-12-16T14:00:00Z', status: 'scheduled', done_count: 0, pending_count: 0 },
]
const INVITES = [{ id: 'i1', class_id: TEACH_CLASS_ID, expires_at: '2026-12-16T00:00:00Z', max_uses: 30, used_count: 4, revoked_at: null, created_at: '2026-12-09T00:00:00Z' }]

// The exams a teacher may give (Giao đề of S47): the catalogue RPCs of features/exams/data/exam-catalogue.ts, one format and two published exams.
const FORMATS = [{ id: 'f-topik-ii', code: 'topik-ii', name: 'TOPIK II', skills: ['reading'], level_min: 3, level_max: 6, exam_count: 2 }]
const published = { features: null, my_attempts: 0, my_best_score: null, my_best_max: null, my_open_attempts: 0 }
const PUBLISHED = [
  { ...published, exam_id: 'e1', version_id: 'v1', code: 'luyen-doc-05', title: 'Đề luyện tập 05, phần Đọc', kind: 'practice', sections: [{ skill: 'reading', question_count: 50, duration_seconds: 4200, max_score: 100 }], question_count: 50 },
  { ...published, exam_id: 'e2', version_id: 'v2', code: 'topik-96', title: 'Thi thử TOPIK II kỳ 96', kind: 'test', sections: [{ skill: 'reading', question_count: 50, duration_seconds: 4200, max_score: 100 }], question_count: 50 },
]

// The results of the first assignment (S48): every learner of the class, twelve done (one who left the class), Tuấn waiting for a decision, five
// not started; the shape of fc_classes_list_assignment_results.
const attempt = (id, at, score, outcome = 'counted', note = null) => ({ id, assignment_status: outcome, assignment_note: note, status: 'submitted', skill: null, received_at: at, submitted_at: at, late: false, total_score: score, max_score: 40, level: null })
const learnerResult = (member, index) => {
  if (member.display_name === 'Tuấn') return { user_id: member.user_id, display_name: member.display_name, in_class: true, status: 'pending', score: null, counted_count: 0, pending_count: 1, attempts: [attempt(`t-${index}`, '2026-12-09T14:07:00Z', 33, 'pending_verification', 'left_class')] }
  if (index >= 13) return { user_id: member.user_id, display_name: member.display_name, in_class: true, status: 'not_started', score: null, counted_count: 0, pending_count: 0, attempts: [] }
  const score = 40 - (index % 9)
  return { user_id: member.user_id, display_name: member.display_name, in_class: true, status: 'done', score: { attempt_id: `a-${index}`, total_score: score, max_score: 40, level: null, skill: null, late: false }, counted_count: 1, pending_count: 0, attempts: [attempt(`a-${index}`, '2026-12-09T12:40:00Z', score)] }
}
const RESULTS = () => ({
  assignment: CLASS_ASSIGNMENTS[0],
  learners: [
    ...MEMBERS.map(learnerResult),
    { user_id: '00000000-0000-4000-8000-0000000d9999', display_name: 'Minh Anh', in_class: false, status: 'done', score: { attempt_id: 'gone', total_score: 28, max_score: 40, level: null, skill: null, late: false }, counted_count: 1, pending_count: 0, attempts: [attempt('gone', '2026-12-08T10:00:00Z', 28)] },
  ],
})

// The weak spots of the teacher's class (S49 heatmap, fc_exams_get_class_weak_spots): one reading version, the most missed questions first,
// three learners needing help and one drill already given; the shape of features/exams/data/exam-class-heatmap.ts.
export const REMEDIATION_ID = '00000000-0000-4000-8000-0000000e4001'
const weak = (ref, number, attemptCount, wrongCount, blankCount) => ({ versionId: 'v1', ref, number, skill: 'reading', attemptCount, wrongCount, blankCount, wrongRate: Math.round(((wrongCount + blankCount) / attemptCount) * 10000) / 10000 })
const WEAK_QUESTIONS = [weak('q12', 12, 12, 8, 1), weak('q31', 31, 12, 5, 2), weak('q7', 7, 12, 6, 0), weak('q3', 3, 12, 3, 0), weak('q44', 44, 12, 2, 1), weak('q20', 20, 12, 1, 0)]
const NEEDING_HELP = [
  { userId: MEMBERS[3].user_id, displayName: MEMBERS[3].display_name, attemptCount: 1, averagePercent: 52.5, weakestSkill: 'reading' },
  { userId: MEMBERS[8].user_id, displayName: MEMBERS[8].display_name, attemptCount: 2, averagePercent: 61, weakestSkill: 'reading' },
  { userId: MEMBERS[12].user_id, displayName: null, attemptCount: 1, averagePercent: null, weakestSkill: null },
]
const REMEDIATIONS = [
  {
    id: REMEDIATION_ID, classId: TEACH_CLASS_ID, versionId: 'v1', examId: 'e1', examTitle: 'Đề luyện tập 05, phần Đọc', title: 'Ôn câu đọc hay sai',
    questionRefs: ['q12', 'q7'], questions: [{ ref: 'q12', number: 12, skill: 'reading' }, { ref: 'q7', number: 7, skill: 'reading' }],
    dueAt: '2026-12-12T14:00:00Z', createdBy: '00000000-0000-4000-8000-0000000d9000', createdAt: '2026-12-08T03:00:00Z',
  },
]
const CLASS_VERSIONS = [{ versionId: 'v1', examId: 'e1', examTitle: 'Đề luyện tập 05, phần Đọc', versionNumber: 1, available: true }]
const weakSpots = (body, state) => {
  const classId = typeof body.p_class_id === 'string' ? body.p_class_id : TEACH_CLASS_ID
  const versionId = typeof body.p_version_id === 'string' ? body.p_version_id : null
  if (state === 'empty' || classId !== TEACH_CLASS_ID) return { classId, versionId, attemptCount: 0, versions: [], questions: [], studentsNeedingHelp: [], remediations: [] }
  return { classId, versionId, attemptCount: 12, versions: CLASS_VERSIONS, questions: WEAK_QUESTIONS, studentsNeedingHelp: NEEDING_HELP, remediations: REMEDIATIONS }
}

const ANSWERS = {
  fc_accounts_get_my_capabilities: () => [{ scope_kind: 'personal', scope_id: null, capability: 'class.create' }],
  fc_accounts_get_my_profile: () => ({ display_name: 'Maya', native_language_id: null, learning_goal: null }),
  fc_classes_list_my_classes: () => LEARNING,
  fc_classes_list_my_assignments: () => MINE,
  fc_classes_list_class_roster: () => MATES,
  fc_classes_list_my_teaching_classes: () => TEACHING,
  fc_classes_get_class: (body) => TEACHING.find((row) => row.id === body.p_class) ?? TEACHING[0],
  fc_classes_list_class_members: () => MEMBERS,
  fc_classes_list_class_assignments: () => CLASS_ASSIGNMENTS,
  fc_classes_list_class_invite_links: () => INVITES,
  fc_classes_list_assignment_results: () => RESULTS(),
  fc_exams_list_formats: () => FORMATS,
  fc_exams_list_published_exams: () => PUBLISHED,
  fc_exams_get_class_weak_spots: weakSpots,
  fc_exams_assign_class_remediation: () => '00000000-0000-4000-8000-0000000e4002',
}

/** The fake answer of one RPC, or undefined for a name the fixture does not know (the run then cuts it like any other backend call). */
export function classAnswer(name, body = {}, state = '') {
  const answer = ANSWERS[name]
  return answer === undefined ? undefined : answer(body, state)
}

export const CLASS_RPCS = Object.keys(ANSWERS)
