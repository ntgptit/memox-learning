import type { Page, Route } from '@playwright/test'

/**
 * The exam area runs on the device for a learner (docs/architecture/offline-sync.md step 4): seedExamDevice puts the rows the sync would
 * bring into the local database. Staff trials stay on the server RPCs, which mockExamBackend answers.
 *
 * A small in-memory stand-in for the exam RPCs (supabase/migrations/20261111080000_exam_taking.sql), enough for
 * the exam area to run end to end with the backend cut: one TOPIK I exam with a listening group (an audio clip, two multiple
 * choice questions) and a reading group (a passage, one multiple choice and one fill question). Questions and groups are named as
 * a published version names them (q1.., g1..). It grades like the server
 * does, keeps the answer keys to itself until a question is checked or the attempt is closed, and records every call.
 * Pass it as `mocks` of `openSignedIn`.
 */

const FORMAT = 'f0000000-0000-4000-8000-000000000001'
export const EXAM = 'e0000000-0000-4000-8000-000000000001'
export const VERSION = 'b0000000-0000-4000-8000-000000000001'
const AUDIO = 'c0000000-0000-4000-8000-000000000001'

type Skill = 'listening' | 'reading'
type Answer = number | string | null

interface Question {
  ref: string
  number: number
  skill: Skill
  type: 'mcq' | 'fill'
  prompt: string
  points: number
  options: string[]
  correct: number | string[]
  explanation: string
}

const QUESTIONS: Question[] = [
  { ref: 'q1', number: 1, skill: 'listening', type: 'mcq', prompt: '남자는 무엇을 하고 싶어 합니까?', points: 2, options: ['책을 소포로 보내기', '상자를 반품하기', '우표를 사기', '편지를 쓰기'], correct: 1, explanation: 'Người nam muốn gửi sách bằng bưu kiện.' },
  { ref: 'q2', number: 2, skill: 'listening', type: 'mcq', prompt: '여자는 어디에서 일합니까?', points: 2, options: ['은행', '우체국', '서점', '식당'], correct: 2, explanation: '' },
  { ref: 'q3', number: 3, skill: 'reading', type: 'mcq', prompt: '이 글의 내용과 같은 것을 고르십시오.', points: 3, options: ['도서관은 주말에 문을 닫습니다.', '도서관은 매일 아홉 시에 문을 엽니다.', '책은 한 번에 두 권까지 빌릴 수 있습니다.', '도서관에는 컴퓨터가 없습니다.'], correct: 2, explanation: 'Câu thứ hai của bài đọc.' },
  { ref: 'q4', number: 4, skill: 'reading', type: 'fill', prompt: '한국의 수도는 어디입니까?', points: 3, options: [], correct: ['서울', 'Seoul'], explanation: 'Thủ đô của Hàn Quốc là Seoul.' },
]

const GROUPS = [
  // The listening group follows a question format: the paper's lead-in, a <보기>, and four short options to a row.
  {
    ref: 'g1', skill: 'listening' as Skill, kind: 'audio', body: '', media: { id: AUDIO, kind: 'audio', object_path: `${AUDIO}.wav` }, transcript: '남자: 이 책을 소포로 보내고 싶은데요.\n여자: 네, 상자는 이쪽에서 고르시면 돼요.',
    paper: {
      instruction: '※ [1~2] 다음을 듣고 __알맞은__ 것을 고르십시오.',
      example: { stem: '가: 어디에 가요?\n나: ______', options: ['학교에 가요.', '학교가 좋아요.', '학교에서 와요.', '학교가 아니에요.'], answer: 1 },
      format: { code: 'nghe-hoi-dap', option_style: 'text', prompt_mode: 'shown' },
    },
  },
  { ref: 'g2', skill: 'reading' as Skill, kind: 'passage', body: '※ [3~4] 다음을 읽고 물음에 답하십시오.\n\n우리 동네 도서관은 매일 아침 아홉 시에 문을 엽니다. 책은 한 번에 다섯 권까지 빌릴 수 있습니다.', media: null, transcript: '', paper: {} },
]

const SECTIONS = [
  { skill: 'listening', position: 1, question_count: 2, duration_seconds: 600, max_score: 4 },
  { skill: 'reading', position: 2, question_count: 2, duration_seconds: 900, max_score: 6 },
]

interface Saved {
  answer: Answer
  time_ms: number
  checked: boolean
  is_correct: boolean | null
}

interface Attempt {
  id: string
  mode: 'practice' | 'mock'
  skill: Skill | null
  status: 'in_progress' | 'submitted' | 'expired'
  started_at: string
  deadline_at: string | null
  submitted_at: string | null
  answers: Map<string, Saved>
  /** A staff member's trial from the admin site (TPK-TRY-01). */
  trial: boolean
}

export interface ExamBackend {
  /** Every RPC the app called, in order: [name, body]. */
  calls: [string, Record<string, unknown>][]
  attempts: Attempt[]
  marks: Map<string, { bookmarked: boolean; note: string }>
  /** While true, saving an answer fails as if the network had dropped. */
  failSaves: boolean
  /** The exam is closed for new attempts (unpublished), or no exam is open at all. */
  closed: boolean
}

/** One second of silence, so the audio element has something to load without the network. */
function silentWav(): string {
  const samples = 8000
  const buffer = Buffer.alloc(44 + samples)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + samples, 4)
  buffer.write('WAVEfmt ', 8)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(8000, 24)
  buffer.writeUInt32LE(8000, 28)
  buffer.writeUInt16LE(1, 32)
  buffer.writeUInt16LE(8, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(samples, 40)
  buffer.fill(128, 44)
  return `data:audio/wav;base64,${buffer.toString('base64')}`
}

const normalize = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()

function isCorrect(question: Question, answer: Answer): boolean {
  if (answer === null) return false
  if (typeof question.correct === 'number') return answer === question.correct
  return typeof answer === 'string' && question.correct.some((accepted) => normalize(accepted) === normalize(answer))
}

const inScope = (attempt: Pick<Attempt, 'skill'>) => QUESTIONS.filter((question) => attempt.skill === null || question.skill === attempt.skill)
const groupOf = (question: Question) => GROUPS.find((group) => group.skill === question.skill)

/** The listening questions take four options to a row, as the paper prints short options. */
const layoutOf = (question: Question) => (question.skill === 'listening' ? { stem_boxes: [], option_columns: 4 } : {})

function snapshotGroups(skill: Skill | null) {
  return GROUPS.filter((group) => skill === null || group.skill === skill).map((group) => ({
    ref: group.ref, skill: group.skill, kind: group.kind, body: group.body, media: group.media, ...group.paper,
    questions: QUESTIONS.filter((question) => question.skill === group.skill).map((question) => ({
      ref: question.ref, number: question.number, type: question.type, prompt: question.prompt, points: question.points, media: null,
      options: question.options.map((body, index) => ({ position: index + 1, body, media: null })), ...layoutOf(question),
    })),
  }))
}

const attemptJson = (attempt: Attempt) => ({
  id: attempt.id, exam_id: EXAM, version_id: VERSION, mode: attempt.mode, skill: attempt.skill, status: attempt.status,
  started_at: attempt.started_at, deadline_at: attempt.deadline_at, submitted_at: attempt.submitted_at, trial: attempt.trial,
})

function grade(attempt: Attempt) {
  const detail = inScope(attempt).map((question) => {
    const saved = attempt.answers.get(question.ref)
    const answer = saved?.answer ?? null
    const correct = isCorrect(question, answer)
    return { ref: question.ref, number: question.number, skill: question.skill, answer, answered: answer !== null, correct, points: question.points, awarded: correct ? question.points : 0, time_ms: saved?.time_ms ?? 0 }
  })
  const sum = (items: typeof detail, pick: (item: (typeof detail)[number]) => number) => items.reduce((total, item) => total + pick(item), 0)
  const sections = SECTIONS.filter((section) => attempt.skill === null || section.skill === attempt.skill).map((section) => {
    const items = detail.filter((item) => item.skill === section.skill)
    return { skill: section.skill, score: sum(items, (item) => item.awarded), max_score: sum(items, (item) => item.points), correct: items.filter((item) => item.correct).length, total: items.length, answered: items.filter((item) => item.answered).length, time_ms: sum(items, (item) => item.time_ms) }
  })
  const total = sum(detail, (item) => item.awarded)
  return {
    detail, sections, total_score: total, max_score: sum(detail, (item) => item.points), correct_count: detail.filter((item) => item.correct).length, answered_count: detail.filter((item) => item.answered).length,
    question_count: detail.length, level: attempt.mode === 'mock' ? (total >= 8 ? 2 : total >= 4 ? 1 : 0) : null,
    duration_ms: attempt.mode === 'mock' ? Date.parse(attempt.submitted_at ?? attempt.started_at) - Date.parse(attempt.started_at) : sum(detail, (item) => item.time_ms),
  }
}

/**
 * Registers the exam backend on the page. `open: false` starts with no exam open. Staff trials (fc_exams_start_trial) go through
 * the same attempt RPCs and, as on the server, stay out of everything the learner RPCs report.
 */
export async function mockExamBackend(page: Page, { open = true }: { open?: boolean } = {}): Promise<ExamBackend> {
  const backend: ExamBackend = { calls: [], attempts: [], marks: new Map(), failSaves: false, closed: !open }
  const own = (id: unknown) => backend.attempts.find((attempt) => attempt.id === id)
  const real = () => backend.attempts.filter((attempt) => !attempt.trial)
  const closedAttempts = () => real().filter((attempt) => attempt.status !== 'in_progress')
  const begin = (mode: Attempt['mode'], skill: Skill | null, trial: boolean) => {
    const running = backend.attempts.find((attempt) => attempt.status === 'in_progress' && attempt.mode === mode && attempt.skill === skill && attempt.trial === trial)
    if (running !== undefined) return payload(running)
    const seconds = SECTIONS.reduce((total, section) => total + section.duration_seconds, 0)
    const attempt: Attempt = {
      id: `aa000000-0000-4000-8000-00000000000${backend.attempts.length + 1}`, mode, skill, status: 'in_progress', started_at: new Date().toISOString(),
      deadline_at: mode === 'mock' ? new Date(Date.now() + seconds * 1000).toISOString() : null, submitted_at: null, answers: new Map(), trial,
    }
    backend.attempts.push(attempt)
    return payload(attempt)
  }

  const payload = (attempt: Attempt) => ({
    attempt: attemptJson(attempt), server_now: new Date().toISOString(), exam: { code: 'topik-i-mock-1', title: 'Đề mô phỏng TOPIK I số 1' }, format: { id: FORMAT, code: 'topik-i', delivery: 'pbt', name: 'TOPIK I' }, version: 1,
    sections: SECTIONS.filter((section) => attempt.skill === null || section.skill === attempt.skill), groups: snapshotGroups(attempt.skill),
    answers: [...attempt.answers].map(([ref, saved]) => {
      const question = QUESTIONS.find((item) => item.ref === ref)
      const key = saved.checked && question !== undefined ? { correct: question.correct, explanation: question.explanation, transcript: groupOf(question)?.transcript ?? '' } : {}
      return { ref, answer: saved.answer, time_ms: saved.time_ms, checked: saved.checked, is_correct: saved.is_correct, ...key }
    }),
    marks: [...backend.marks].map(([ref, mark]) => ({ ref, ...mark })),
  })

  const row = (attempt: Attempt) => {
    const graded = attempt.status === 'in_progress' ? null : grade(attempt)
    return {
      attempt_id: attempt.id, exam_id: EXAM, exam_code: 'topik-i-mock-1', exam_title: 'Đề mô phỏng TOPIK I số 1', format_id: FORMAT, format_code: 'topik-i', version_id: VERSION, version: 1, is_current_version: true,
      mode: attempt.mode, skill: attempt.skill, status: attempt.status, started_at: attempt.started_at, deadline_at: attempt.deadline_at, submitted_at: attempt.submitted_at,
      total_score: graded?.total_score ?? null, max_score: graded?.max_score ?? null, correct_count: graded?.correct_count ?? null,
      answered_count: graded?.answered_count ?? [...attempt.answers.values()].filter((saved) => saved.answer !== null).length, question_count: inScope(attempt).length,
      level: graded?.level ?? null, duration_ms: graded?.duration_ms ?? null, blueprint_version: 1, scale_version: 1, total: real().length,
    }
  }

  const handlers: Record<string, (body: Record<string, unknown>) => unknown> = {
    fc_exams_list_formats: () => (backend.closed ? [] : [{ id: FORMAT, code: 'topik-i', delivery: 'pbt', name: 'TOPIK I', skills: ['listening', 'reading'], level_min: 1, level_max: 2, exam_count: 1 }]),
    fc_exams_list_published_exams: () => {
      if (backend.closed) return []
      const best = closedAttempts().filter((attempt) => attempt.mode === 'mock').map(grade).sort((a, b) => b.total_score - a.total_score)[0]
      return [{
        exam_id: EXAM, version_id: VERSION, version: 1, code: 'topik-i-mock-1', title: 'Đề mô phỏng TOPIK I số 1', published_at: '2026-11-11T00:00:00Z', sections: SECTIONS,
        features: { explanations: true, transcripts: true, vocabulary_deck_id: null }, question_count: QUESTIONS.length, my_attempts: real().length,
        my_best_score: best?.total_score ?? null, my_best_max: best?.max_score ?? null, my_open_attempts: real().length - closedAttempts().length, total: 1,
      }]
    },
    fc_exams_get_overview: () => {
      const closed = closedAttempts().map((attempt) => ({ attempt, graded: grade(attempt) }))
      const scopes = ['full', 'listening', 'reading'].flatMap((scope) => {
        const items = closed.filter((item) => (item.attempt.skill ?? 'full') === scope)
        if (items.length === 0) return []
        const scores = items.map((item) => item.graded.total_score)
        return [{
          scope, closed: items.length, best: Math.max(...scores), average: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
          trend: items.map((item) => ({ attempt_id: item.attempt.id, submitted_at: item.attempt.submitted_at, total_score: item.graded.total_score, max_score: item.graded.max_score, level: item.graded.level })),
        }]
      })
      const wrong = closed.flatMap((item) => item.graded.detail.filter((question) => question.answered && !question.correct).map((question) => ({ number: question.number, attempt: item.attempt.id })))[0]
      return {
        exam: { id: EXAM, code: 'topik-i-mock-1', title: 'Đề mô phỏng TOPIK I số 1' }, format: { id: FORMAT, code: 'topik-i', delivery: 'pbt', name: 'TOPIK I' },
        version: { id: VERSION, version: 1, open: !backend.closed, published_at: '2026-11-11T00:00:00Z', sections: SECTIONS, features: { explanations: true, transcripts: true, vocabulary_deck_id: null }, question_count: QUESTIONS.length },
        stats: {
          attempts: real().length, closed: closed.length, correct: closed.reduce((total, item) => total + item.graded.correct_count, 0), answered: closed.reduce((total, item) => total + item.graded.answered_count, 0),
          questions: closed.reduce((total, item) => total + item.graded.question_count, 0), duration_ms: closed.reduce((total, item) => total + item.graded.duration_ms, 0), last_activity_at: real().length === 0 ? null : new Date().toISOString(),
        },
        open: real().filter((attempt) => attempt.status === 'in_progress').map((attempt) => ({ attempt_id: attempt.id, version: 1, mode: attempt.mode, skill: attempt.skill, started_at: attempt.started_at, deadline_at: attempt.deadline_at, answered: [...attempt.answers.values()].filter((saved) => saved.answer !== null).length })),
        scopes, recent: [...real()].reverse().slice(0, 3).map(row),
        review: { hardest: wrong === undefined ? null : { ref: 'x', number: wrong.number, count: 1, attempt_id: wrong.attempt }, most_skipped: null },
        marks: { bookmarks: [...backend.marks.values()].filter((mark) => mark.bookmarked).length, notes: [...backend.marks.values()].filter((mark) => mark.note !== '').length },
      }
    },
    fc_exams_start_attempt: (body) => {
      const mode = body.p_mode as Attempt['mode']
      const skill = (body.p_skill ?? null) as Skill | null
      if (backend.closed && !backend.attempts.some((attempt) => attempt.status === 'in_progress' && attempt.mode === mode && attempt.skill === skill && !attempt.trial)) {
        return { __error: { code: '23514', message: 'this exam is closed for new attempts' } }
      }
      return begin(mode, skill, false)
    },
    // Staff trials (TPK-TRY-01): the draft is tried even while no exam is open.
    fc_exams_start_trial: (body) => begin(body.p_mode as Attempt['mode'], (body.p_skill ?? null) as Skill | null, true),
    fc_exams_list_trials: () =>
      [...backend.attempts].filter((attempt) => attempt.trial).reverse().map((attempt) => {
        const graded = attempt.status === 'in_progress' ? null : grade(attempt)
        return {
          attempt_id: attempt.id, version_id: VERSION, version: 1, on_draft: true, mode: attempt.mode, skill: attempt.skill, status: attempt.status,
          started_at: attempt.started_at, submitted_at: attempt.submitted_at, total_score: graded?.total_score ?? null, max_score: graded?.max_score ?? null,
          correct_count: graded?.correct_count ?? null, answered_count: graded?.answered_count ?? [...attempt.answers.values()].filter((saved) => saved.answer !== null).length,
          question_count: inScope(attempt).length, level: graded?.level ?? null, duration_ms: graded?.duration_ms ?? null,
        }
      }),
    fc_exams_get_my_attempt: (body) => {
      const attempt = own(body.p_attempt)
      return attempt === undefined ? { __error: { code: '22023', message: 'unknown attempt' } } : payload(attempt)
    },
    fc_exams_save_answer: (body) => {
      const attempt = own(body.p_attempt)
      if (attempt === undefined) return { __error: { code: '22023', message: 'unknown attempt' } }
      if (attempt.status !== 'in_progress') return { status: 'closed' }
      const ref = body.p_question_ref as string
      const before = attempt.answers.get(ref)
      if (before?.checked === true) return { status: 'locked' }
      attempt.answers.set(ref, { answer: (body.p_answer ?? null) as Answer, time_ms: Math.max(before?.time_ms ?? 0, Number(body.p_time_ms ?? 0)), checked: false, is_correct: null })
      return { status: 'saved' }
    },
    fc_exams_check_answer: (body) => {
      const attempt = own(body.p_attempt)
      const question = QUESTIONS.find((item) => item.ref === body.p_question_ref)
      if (attempt === undefined || question === undefined) return { __error: { code: '22023', message: 'unknown attempt' } }
      if (attempt.mode !== 'practice') return { __error: { code: '23514', message: 'not a practice attempt' } }
      const before = attempt.answers.get(question.ref)
      const saved: Saved = before?.checked === true ? before : { answer: body.p_answer as Answer, time_ms: Number(body.p_time_ms ?? 0), checked: true, is_correct: isCorrect(question, body.p_answer as Answer) }
      attempt.answers.set(question.ref, saved)
      return { status: 'checked', answer: saved.answer, is_correct: saved.is_correct, correct: question.correct, explanation: question.explanation, transcript: groupOf(question)?.transcript ?? '' }
    },
    fc_exams_submit_attempt: (body) => {
      const attempt = own(body.p_attempt)
      if (attempt === undefined) return { __error: { code: '22023', message: 'unknown attempt' } }
      if (attempt.status === 'in_progress') {
        attempt.status = 'submitted'
        attempt.submitted_at = new Date().toISOString()
      }
      return { attempt_id: attempt.id, status: attempt.status }
    },
    fc_exams_discard_attempt: (body) => {
      backend.attempts = backend.attempts.filter((attempt) => attempt.id !== body.p_attempt)
      return null
    },
    fc_exams_get_my_result: (body) => {
      const attempt = own(body.p_attempt)
      if (attempt === undefined) return { __error: { code: '22023', message: 'unknown attempt' } }
      if (attempt.status === 'in_progress') return { __error: { code: '23514', message: 'the attempt is not closed yet' } }
      const graded = grade(attempt)
      return {
        attempt: attemptJson(attempt), exam: { code: 'topik-i-mock-1', title: 'Đề mô phỏng TOPIK I số 1' }, format: { id: FORMAT }, version: 1, is_current_version: true, blueprint_version: 1, scale_version: 1,
        result: { total_score: graded.total_score, max_score: graded.max_score, correct_count: graded.correct_count, answered_count: graded.answered_count, question_count: graded.question_count, level: graded.level, duration_ms: graded.duration_ms, graded_at: attempt.submitted_at, sections: graded.sections },
        questions: graded.detail.map((item) => {
          const question = QUESTIONS.find((candidate) => candidate.ref === item.ref)
          return { ...item, right_answer: question?.correct ?? 1, explanation: question?.explanation ?? '' }
        }),
        transcripts: Object.fromEntries(GROUPS.filter((group) => attempt.skill === null || group.skill === attempt.skill).map((group) => [group.ref, group.transcript])),
        groups: snapshotGroups(attempt.skill), marks: [...backend.marks].map(([ref, mark]) => ({ ref, ...mark })),
      }
    },
    fc_exams_list_my_attempts: (body) => {
      // Like the server: newest first, filtered by state, one page, and the total of the filtered list on every row.
      const rows = [...real()].reverse().filter((attempt) => body.p_state === null || body.p_state === undefined || (body.p_state === 'open') === (attempt.status === 'in_progress'))
      const limit = typeof body.p_limit === 'number' ? body.p_limit : 30
      return rows.slice(0, limit).map((attempt) => ({ ...row(attempt), total: rows.length }))
    },
    fc_exams_get_my_progress: () =>
      closedAttempts().filter((attempt) => attempt.mode === 'mock').map((attempt) => {
        const graded = grade(attempt)
        return { attempt_id: attempt.id, exam_code: 'topik-i-mock-1', exam_title: 'Đề mô phỏng TOPIK I số 1', submitted_at: attempt.submitted_at, total_score: graded.total_score, max_score: graded.max_score, level: graded.level, sections: graded.sections, blueprint_version: 1, scale_version: 1 }
      }),
    fc_exams_set_mark: (body) => {
      const ref = body.p_question_ref as string
      const note = String(body.p_note ?? '').trim()
      if (body.p_bookmarked !== true && note === '') backend.marks.delete(ref)
      else backend.marks.set(ref, { bookmarked: body.p_bookmarked === true, note })
      return null
    },
    fc_exams_list_my_marks: () =>
      [...backend.marks].map(([ref, mark]) => {
        const question = QUESTIONS.find((item) => item.ref === ref)
        return { version_id: VERSION, version: 1, question_ref: ref, number: question?.number ?? 0, skill: question?.skill ?? 'reading', prompt: question?.prompt ?? '', bookmarked: mark.bookmarked, note: mark.note, updated_at: new Date().toISOString(), review_attempt_id: closedAttempts().at(-1)?.id ?? null }
      }),
  }

  await page.route(/supabase\.co\/rest\/v1\/rpc\/(exam_[a-z_]+|fc_exams_start_trial|fc_exams_list_trials)(\?|$)/, async (route: Route) => {
    const name = /\/rpc\/([a-z_]+)/.exec(route.request().url())?.[1] ?? ''
    const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>
    backend.calls.push([name, body])
    if (name === 'fc_exams_save_answer' && backend.failSaves) return route.abort('internetdisconnected')
    const handler = handlers[name]
    // Not a learner or trial RPC (the authoring ones of support.ts mockExamBuilder): left to an earlier route, or the cut backend.
    if (handler === undefined) return route.fallback()
    const answer = handler(body) as { __error?: { code: string; message: string } } | null
    if (answer !== null && typeof answer === 'object' && '__error' in answer) return route.fulfill({ status: 400, json: answer.__error })
    return route.fulfill({ json: answer })
  })
  // The media function: the public address of the exam's audio clip.
  await page.route(/supabase\.co\/functions\/v1\/media/, (route) => route.fulfill({ json: { urls: { [AUDIO]: silentWav() } } }))
  return backend
}

const SCALE = 'd0000000-0000-4000-8000-000000000001'
const EXAM_TITLE = { code: 'topik-i-mock-1', title: 'Đề mô phỏng TOPIK I số 1' }
const FORMAT_JSON = { code: 'topik-i', delivery: 'pbt', name: 'TOPIK I' }

/** The version's content as exam_version_contents, exam_version_keys and exam_version_transcripts hold it. */
function deviceContent() {
  const snapshot = {
    exam: EXAM_TITLE,
    format: FORMAT_JSON,
    sections: SECTIONS,
    groups: GROUPS.map((group, index) => ({
      ref: group.ref, skill: group.skill, kind: group.kind, body: group.body, media: group.media, position: index + 1, ...group.paper,
      questions: QUESTIONS.filter((question) => question.skill === group.skill).map((question) => ({
        ref: question.ref, type: question.type, prompt: question.prompt, points: question.points, media: null,
        options: question.options.map((body, position) => ({ position: position + 1, body, media: null })), ...layoutOf(question),
      })),
    })),
  }
  const keys = Object.fromEntries(QUESTIONS.map((question) => [question.ref, { correct: question.correct, explanation: question.explanation }]))
  const transcripts = Object.fromEntries(GROUPS.filter((group) => group.transcript !== '').map((group) => [group.ref, group.transcript]))
  return { snapshot, keys, transcripts }
}

/** Rows of the local database the app reads, through the e2e hook (support.ts localSql runs one; this runs a list in order). */
async function runLocal(page: Page, statements: [string, unknown[]][]): Promise<void> {
  await page.waitForFunction(() => window.__studybloomE2E !== undefined)
  // One transaction: the catalogue and the content arrive together, as a sync checkpoint does on a real device. Row by
  // row, the exam page could see the version before its content and offer the download (a flaky "Tải đề về máy?").
  await page.evaluate(async (list) => window.__studybloomE2E!.executeAll(list), statements)
}

/**
 * Puts the exam catalogue on the device as the stream exam_catalogue would (one TOPIK I exam, levels 1 from 4 points and 2 from
 * 8), and the content of its version as exam_content would once downloaded. `downloaded: false` leaves the content out (D7).
 * Call it after the page has loaded (openSignedIn); the screens read the rows as they arrive.
 */
export async function seedExamDevice(page: Page, { downloaded = true }: { downloaded?: boolean } = {}): Promise<void> {
  const seconds = SECTIONS.reduce((total, section) => total + section.duration_seconds, 0)
  const score = QUESTIONS.reduce((total, question) => total + question.points, 0)
  const statements: [string, unknown[]][] = [
    ['INSERT INTO exam_formats (id, code, delivery, name) VALUES (?, ?, ?, ?)', [FORMAT, FORMAT_JSON.code, FORMAT_JSON.delivery, FORMAT_JSON.name]],
    ['INSERT INTO exams (id, vocabulary_deck_id) VALUES (?, NULL)', [EXAM]],
    [
      `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
       VALUES (?, ?, 1, ?, ?, ?, ?, '2026-11-11T00:00:00.000Z', NULL, ?, ?, ?, ?)`,
      [VERSION, EXAM, SCALE, QUESTIONS.length, score, seconds, JSON.stringify(EXAM_TITLE), JSON.stringify(FORMAT_JSON), JSON.stringify(SECTIONS), JSON.stringify({ id: 'blueprint-1', version: 1 })],
    ],
    ['INSERT INTO exam_scoring_scales (id, blueprint_id, version) VALUES (?, ?, 1)', [SCALE, 'blueprint-1']],
    ['INSERT INTO exam_scoring_bands (id, scale_id, level, min_total) VALUES (?, ?, 1, 4), (?, ?, 2, 8)', [`${SCALE}:1`, SCALE, `${SCALE}:2`, SCALE]],
  ]
  if (downloaded) statements.push(...examContentStatements())
  await runLocal(page, statements)
}

function examContentStatements(): [string, unknown[]][] {
  const { snapshot, keys, transcripts } = deviceContent()
  const groupOfQuestion = (question: Question) => GROUPS.find((group) => group.skill === question.skill)?.ref ?? ''
  return [
    ['INSERT INTO exam_version_contents (id, snapshot) VALUES (?, ?)', [VERSION, JSON.stringify(snapshot)]],
    ['INSERT INTO exam_version_keys (id, keys) VALUES (?, ?)', [VERSION, JSON.stringify(keys)]],
    ['INSERT INTO exam_version_transcripts (id, transcripts) VALUES (?, ?)', [VERSION, JSON.stringify(transcripts)]],
    ...QUESTIONS.map((question): [string, unknown[]] => [
      'INSERT INTO exam_version_index (id, version_id, ref, number, skill, group_ref, type, points) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [`${VERSION}:${question.ref}`, VERSION, question.ref, question.number, question.skill, groupOfQuestion(question), question.type, question.points],
    ]),
  ]
}

/** The content of the version arriving on the device, as the stream exam_content brings it after a download. */
export async function deliverExamContent(page: Page): Promise<void> {
  await runLocal(page, examContentStatements())
}

/** The media function: the public address of the exam's audio clip (media is still read online, docs/architecture/offline-sync.md step 5). */
export async function mockExamMedia(page: Page): Promise<void> {
  await page.route(/supabase\.co\/functions\/v1\/media/, (route) => route.fulfill({ json: { urls: { [AUDIO]: silentWav() } } }))
}
