// Fake answers of the server RPCs behind the teacher's exam screens (S49 "Đề của tôi", S50 authoring, S51 review, S52 trials), for
// `verify:screen --rpc teach-exams` and the SP suite: the backend is cut there, and these screens read the server only (not the local
// database a seed fills). Data only, in the shape the app's parsers read (features/classes/data/my-content-rpc.ts,
// features/exam-authoring/data/exam-authoring.ts, exam-builder-admin.ts, exam-review-admin.ts, features/exams/data/exam-trials.ts); the
// e2e mocks (apps/web/e2e/support.ts mockExamBuilder) answer the same names. No number here is a rule of the app: it is sample content.

/** The teacher's draft every route of this fixture opens: /teach/exams/<TEACH_EXAM_ID>. */
export const TEACH_EXAM_ID = '00000000-0000-4000-8000-0000000e7001'
const PUBLISHED_EXAM_ID = '00000000-0000-4000-8000-0000000e7002'
const VERSION_ID = '00000000-0000-4000-8000-0000000e7101'

const audio = { id: 'm-a1', name: 'bai-1-4.mp3', kind: 'audio', status: 'draft' }
const audio2 = { id: 'm-a2', name: 'bai-5-6.mp3', kind: 'audio', status: 'published' }

const mcq = (id, prompt, options, correct, points) => ({
  id, type: 'mcq', prompt, stem_boxes: [], media: null, points, options: options.map((body) => ({ body, media: null })), correct, accepted: null, explanation: '', tag_ids: [],
})

const FRAME = { format_code: 'topik-i', format_name: 'TOPIK I', skill: 'listening', question_count: 30, duration_seconds: 2400, max_score: 100, points: null }

const GROUPS = [
  {
    id: 'g-1', instruction: '※ [1～4] 다음을 듣고 물음에 맞는 대답을 고르십시오.', example: null, body: '', transcript: '남자: 공부를 해요?\n여자: 네, 공부를 해요.',
    media: audio, audio_start_ms: null, option_kind: 'text', option_columns: 2, prompt_mode: 'hidden', source_id: null,
    questions: [
      mcq('q-1', '', ['네, 공부를 해요.', '아니요, 공부예요.', '네, 공부가 아니에요.', '아니요, 공부를 해요.'], 1, 4),
      mcq('q-2', '', ['네, 책이 있어요.', '네, 책이 많아요.', '아니요, 책이 좋아요.', '아니요, 책이 커요.'], 2, 4),
      mcq('q-3', '', ['친구를 만나요.', '친구가 와요.', '친구하고 가요.', '친구가 많아요.'], null, 3),
    ],
  },
  {
    id: 'g-2', instruction: '※ [5～6] 다음을 듣고 이어지는 말을 고르십시오.', example: null, body: '', transcript: '여자: 생일 축하해요.',
    media: audio2, audio_start_ms: null, option_kind: 'text', option_columns: 2, prompt_mode: 'hidden', source_id: null,
    questions: [mcq('q-5', '', ['고마워요.', '미안해요.', '괜찮아요.', '반가워요.'], 1, 4)],
  },
]

const numbered = () => {
  let next = 1
  return GROUPS.map((group, index) => ({ ...group, position: index + 1, first_number: next, questions: group.questions.map((question) => ({ ...question, number: next++ })) }))
}

const MY_EXAMS = [
  { id: TEACH_EXAM_ID, code: 'GV-0612', title: 'Đề luyện Nghe tuần 6', status: 'draft', archived_at: null, format_name: 'TOPIK I', question_count: 4, total_questions: 30 },
  { id: PUBLISHED_EXAM_ID, code: 'GV-0601', title: 'Đề luyện Đọc tuần 5', status: 'published', archived_at: null, format_name: 'TOPIK I', question_count: 40, total_questions: 40 },
]

const VERSIONS = [{ id: VERSION_ID, version: 1, total_questions: 30, total_score: 100, total_seconds: 2400, published_at: '2026-12-01T02:00:00Z', unpublished_at: '2026-12-05T02:00:00Z' }]

const authoring = () => ({
  exam: { id: TEACH_EXAM_ID, title: 'Đề luyện Nghe tuần 6', code: 'GV-0612', status: 'draft', audio_mode: 'per_group', audio_media: null, personal: true, kind: 'practice', kind_locked: false },
  frame: FRAME,
  groups: numbered(),
})

const check = () => {
  const groups = numbered()
  const questions = groups.flatMap((group) => group.questions.map((question) => ({ group, question })))
  const score = questions.reduce((sum, { question }) => sum + question.points, 0)
  return {
    ready: false,
    issues: [
      { code: 'count_mismatch', skill: 'listening', expected: FRAME.question_count, actual: questions.length },
      { code: 'score_mismatch', skill: 'listening', expected: FRAME.max_score, actual: score },
      ...questions.filter(({ question }) => question.correct === null).map(({ group, question }) => ({ code: 'answer_missing', position: group.position, number: question.number })),
    ],
    sections: [{ skill: 'listening', position: 1, question_count: FRAME.question_count, max_score: FRAME.max_score, duration_seconds: FRAME.duration_seconds, actual_count: questions.length, actual_score: score }],
    items: groups.map((group) => ({
      position: group.position, group_id: group.id, skill: 'listening', kind: 'audio', excerpt: '', media_id: group.media?.id ?? null, question_count: group.questions.length,
      score: group.questions.reduce((sum, question) => sum + question.points, 0), retired: 0,
    })),
    total_seconds: FRAME.duration_seconds,
  }
}

const detail = () => ({
  exam: { id: TEACH_EXAM_ID, code: 'GV-0612', title: 'Đề luyện Nghe tuần 6', status: 'draft', vocabulary_deck_id: null },
  blueprint: { id: 'b-topik-i-listening', version: 1, status: 'active', format_name: 'TOPIK I' },
  check: check(),
  versions: VERSIONS,
})

const option = (position, body) => ({ position, body, media: null })
const review = () => ({
  exam: { code: 'GV-0612', title: 'Đề luyện Nghe tuần 6' },
  sections: [{ skill: 'listening', question_count: 4, duration_seconds: 2400, max_score: 15 }],
  groups: numbered().map((group) => ({
    ref: group.id, skill: 'listening', kind: 'audio', body: '', media: null,
    questions: group.questions.map((question) => ({
      ref: question.id, type: 'mcq', prompt: question.prompt, media: null, points: question.points,
      options: question.options.map((one, index) => option(index + 1, one.body)),
      answer: { correct: question.correct, explanation: '' },
    })),
  })),
})

const trial = (attempt, mode, skill, status, score) => ({
  attempt_id: attempt, version_id: VERSION_ID, version: 1, on_draft: true, mode, skill, status, started_at: '2026-12-09T01:00:00Z',
  submitted_at: status === 'in_progress' ? null : '2026-12-09T01:40:00Z', total_score: score, max_score: score === null ? null : 15, correct_count: score === null ? null : 2,
  answered_count: 3, question_count: 4, level: null, duration_ms: status === 'in_progress' ? null : 2400000,
})
const TRIALS = [trial('00000000-0000-4000-8000-0000000e7201', 'mock', null, 'submitted', 8), trial('00000000-0000-4000-8000-0000000e7202', 'practice', 'listening', 'in_progress', null)]

// The two trials as the attempt, result and review screens read them (fc_exams_get_my_attempt, fc_exams_get_my_result), in the shape of
// apps/web/e2e/exam-fixture.ts: the submitted mock (two right, one wrong, one blank) and the running practice (one answer saved).
const MOCK_TRIAL = TRIALS[0].attempt_id
const PRACTICE_TRIAL = TRIALS[1].attempt_id
export const TEACH_TRIAL_IDS = { submitted: MOCK_TRIAL, running: PRACTICE_TRIAL }
const SECTIONS = [{ skill: 'listening', position: 1, question_count: 4, duration_seconds: 2400, max_score: 15 }]
const PAPER_FORMAT = { id: 'f-topik-i', code: 'topik-i', delivery: 'pbt', name: 'TOPIK I' }
const SAVED = { [MOCK_TRIAL]: { 'q-1': 1, 'q-2': 3, 'q-5': 1 }, [PRACTICE_TRIAL]: { 'q-1': 1 } }

const snapshotGroups = () =>
  numbered().map((group) => ({
    ref: group.id, skill: 'listening', kind: 'audio', body: '', media: null, instruction: group.instruction,
    questions: group.questions.map((question) => ({
      ref: question.id, number: question.number, type: 'mcq', prompt: question.prompt, points: question.points, media: null,
      options: question.options.map((one, index) => ({ position: index + 1, body: one.body, media: null })), stem_boxes: [], option_columns: group.option_columns,
    })),
  }))

const attemptJson = (id) => {
  const submitted = id === MOCK_TRIAL
  return {
    id, exam_id: TEACH_EXAM_ID, version_id: VERSION_ID, mode: submitted ? 'mock' : 'practice', skill: submitted ? null : 'listening', status: submitted ? 'submitted' : 'in_progress',
    started_at: '2026-12-09T01:00:00Z', deadline_at: submitted ? '2026-12-09T01:40:00Z' : null, submitted_at: submitted ? '2026-12-09T01:40:00Z' : null, trial: true,
  }
}

const attemptPayload = (id) => ({
  attempt: attemptJson(id), server_now: '2026-12-09T02:00:00Z', exam: { code: 'GV-0612', title: 'Đề luyện Nghe tuần 6' }, format: PAPER_FORMAT, version: 1,
  sections: SECTIONS, groups: snapshotGroups(),
  answers: Object.entries(SAVED[id] ?? {}).map(([ref, answer]) => ({ ref, answer, time_ms: 20000, checked: false, is_correct: null })),
  marks: [],
})

const resultPayload = (id) => {
  const saved = SAVED[id] ?? {}
  const detail = numbered().flatMap((group) => group.questions).map((question) => {
    const answer = saved[question.id] ?? null
    const correct = answer !== null && answer === question.correct
    return { ref: question.id, number: question.number, skill: 'listening', answer, answered: answer !== null, correct, points: question.points, awarded: correct ? question.points : 0, time_ms: 20000, right_answer: question.correct ?? 1, explanation: '' }
  })
  const total = detail.reduce((sum, item) => sum + item.awarded, 0)
  const max = detail.reduce((sum, item) => sum + item.points, 0)
  const correct = detail.filter((item) => item.correct).length
  const answered = detail.filter((item) => item.answered).length
  return {
    attempt: attemptJson(id), exam: { code: 'GV-0612', title: 'Đề luyện Nghe tuần 6' }, format: { id: PAPER_FORMAT.id }, version: 1, is_current_version: true, blueprint_version: 1, scale_version: 1,
    result: {
      total_score: total, max_score: max, correct_count: correct, answered_count: answered, question_count: detail.length, level: null, duration_ms: 2400000, graded_at: '2026-12-09T01:40:00Z',
      sections: [{ skill: 'listening', score: total, max_score: max, correct, total: detail.length, answered, time_ms: 80000 }],
    },
    questions: detail,
    transcripts: Object.fromEntries(GROUPS.map((group) => [group.id, group.transcript])),
    groups: snapshotGroups(), marks: [],
  }
}

const WRITING_PROMPTS = [
  {
    id: '00000000-0000-4000-8000-0000000e7353',
    formatId: '00000000-0000-4000-8000-0000000e0001',
    taskNumber: 53,
    title: 'Câu 53: Thói quen đọc sách của giới trẻ',
    prompt: '다음을 참고하여 ‘청년층 독서율 변화와 원인’에 대한 글을 200~300자로 쓰십시오.',
    chartData: { title: 'Tỉ lệ đọc sách theo năm', unit: '%', '2020': 58, '2022': 52, '2024': 64 },
    minChars: 200,
    maxChars: 300,
    sampleBand5: '최근 청년층의 독서율은 변화를 보이고 있다.',
    sampleBand6: '조사 결과에 따르면 청년층 독서율은 다시 증가하는 추세이다.',
    createdAt: '2026-12-01T00:00:00Z',
  },
  {
    id: '00000000-0000-4000-8000-0000000e7354',
    formatId: '00000000-0000-4000-8000-0000000e0001',
    taskNumber: 54,
    title: 'Câu 54: Vai trò của AI trong giáo dục',
    prompt: '인공지능 시대에서 교육의 역할과 학습자의 태도에 대해 600~700자로 쓰십시오.',
    chartData: null,
    minChars: 600,
    maxChars: 700,
    sampleBand5: '인공지능이 발전하면서 교육 환경도 변하고 있다.',
    sampleBand6: '오늘날 인공지능 기술의 확산은 교육 패러다임의 전환을 요구한다.',
    createdAt: '2026-12-01T00:00:00Z',
  },
]

const ARENA_ENTRY = {
  id: '00000000-0000-4000-8000-0000000e7411',
  eventId: '00000000-0000-4000-8000-0000000e7401',
  attemptId: '00000000-0000-4000-8000-0000000e0402',
  totalScore: 84,
  maxScore: 100,
  durationMs: 3180000,
  publicOptIn: true,
  displayName: 'Minh Anh',
  joinedAt: '2026-12-20T08:00:00Z',
  submittedAt: '2026-12-20T09:05:00Z',
}

const arenaEvents = () => {
  const now = Date.now()
  return [
    {
      id: '00000000-0000-4000-8000-0000000e7401',
      examId: '00000000-0000-4000-8000-0000000e0100',
      examTitle: 'TOPIK II 제102회 읽기',
      versionId: '00000000-0000-4000-8000-0000000e0210',
      title: 'Đấu trường TOPIK II · Tuần 51',
      startsAt: new Date(now - 3600000).toISOString(),
      endsAt: new Date(now + 7200000).toISOString(),
      status: 'live',
      participantCount: 84,
      submittedCount: 52,
      myEntry: ARENA_ENTRY,
    },
    {
      id: '00000000-0000-4000-8000-0000000e7402',
      examId: '00000000-0000-4000-8000-0000000e0101',
      examTitle: 'TOPIK II 제102회 듣기',
      versionId: '00000000-0000-4000-8000-0000000e0201',
      title: 'Đấu trường Nghe hiểu · Tuần 52',
      startsAt: new Date(now + 86400000).toISOString(),
      endsAt: new Date(now + 97200000).toISOString(),
      status: 'scheduled',
      participantCount: 31,
      submittedCount: 0,
      myEntry: null,
    },
  ]
}

const ARENA_STANDINGS = {
  eventId: '00000000-0000-4000-8000-0000000e7401',
  status: 'live',
  participantCount: 84,
  submittedCount: 52,
  averageScore: 62,
  topScore: 96,
  maxScore: 100,
  myEntry: ARENA_ENTRY,
  myRank: 4,
  myPercentile: 92.3,
  histogram: [
    { from: 0, to: 39, count: 6 },
    { from: 40, to: 59, count: 16 },
    { from: 60, to: 79, count: 20 },
    { from: 80, to: 100, count: 10 },
  ],
  leaderboard: [
    { rank: 1, displayName: 'Hoàng Nam', totalScore: 96, maxScore: 100, durationMs: 2940000, isMe: false },
    { rank: 2, displayName: null, totalScore: 90, maxScore: 100, durationMs: 3100000, isMe: false },
    { rank: 4, displayName: 'Minh Anh', totalScore: 84, maxScore: 100, durationMs: 3180000, isMe: true },
  ],
}

/** The RPCs this fixture answers, by name: a function of the request body, so the reads of one exam can check its id. */
const ANSWERS = {
  fc_accounts_get_my_capabilities: () => [{ scope_kind: 'personal', scope_id: null, capability: 'class.create' }],
  fc_exams_list_my_exams: (_body, state) => (state === 'empty' ? [] : MY_EXAMS),
  fc_exams_get_authoring: () => authoring(),
  fc_exams_get_exam: () => detail(),
  fc_exams_preview_exam: () => review(),
  fc_exams_get_exam_version: () => review(),
  fc_exams_list_trials: (_body, state) => (state === 'empty' ? [] : TRIALS),
  fc_exams_get_my_attempt: (body) => attemptPayload(body?.p_attempt ?? PRACTICE_TRIAL),
  fc_exams_get_my_result: (body) => resultPayload(body?.p_attempt ?? MOCK_TRIAL),
  fc_exams_list_writing_prompts: (_body, state) => (state === 'empty' ? [] : WRITING_PROMPTS),
  fc_exams_list_my_writing_submissions: () => [],
  fc_exams_list_arena_events: (_body, state) => (state === 'empty' ? [] : arenaEvents()),
  fc_exams_get_arena_standings: (body) => ({ ...ARENA_STANDINGS, eventId: body?.p_event_id ?? ARENA_STANDINGS.eventId }),
}

/** The fake answer of `name`, or undefined when this fixture does not answer it (the backend stays cut for it). */
export function teachExamAnswer(name, body = {}, state = 'data') {
  const answer = ANSWERS[name]
  return answer === undefined ? undefined : answer(body, state)
}

export const TEACH_EXAM_RPCS = Object.keys(ANSWERS)
