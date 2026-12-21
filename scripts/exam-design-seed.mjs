// The `exam-design` seed of verify-screen: the data of the owner's design reference (docs/archive/plans/2026-12-02-exam-pages-design-reference.md), so the
// exam screens can be put beside the pictures. One TOPIK II paper format, a reading exam (50 questions of 2 points, content on the device, an old
// version and the current one) and a listening exam (catalogue only). Reading attempts, newest first:
//  - a mock of the reading part, running, 1 of 50 answered (started a few seconds before the seed runs, so its clock reads about 69:42);
//  - a mock of the reading part, expired 2026-12-01 16:32 after 1 h 10 min, 2 of 50 correct (4/100);
//  - a mock of the whole paper, submitted 2026-11-20, 6 correct (12/100);
//  - a practice of the reading part on the old version, submitted 2026-11-17 00:41 after 1 min 33 s, 1 correct (2/100).
// Listening: a practice submitted and a mock running. No marks (the reference shows the empty state).
// Ids are fixed: format ...e0001, reading exam ...e0100 (old version ...e0200, current ...e0210), listening exam ...e0101 (...e0201), attempts ...e04xx.
const id = (tail) => `00000000-0000-4000-8000-0000000${tail}`
const FORMAT = id('e0001')
const SCALE = id('e0002')
const READING = id('e0100')
const LISTENING = id('e0101')
const READING_OLD = id('e0200')
const READING_NOW = id('e0210')
const LISTENING_NOW = id('e0201')

export const EXAM_DESIGN_IDS = { format: FORMAT, reading: READING, listening: LISTENING, running: id('e0400'), expired: id('e0401'), whole: id('e0402'), old: id('e0403') }

const FIRST = { prompt: '이 동네로 이사를 (    ) 일 년이 됐다.', options: ['온 지', '올 때', '오거나', '오다가'] }
const QUESTIONS = Array.from({ length: 50 }, (_, index) => ({
  ref: `q${index + 1}`,
  number: index + 1,
  prompt: index === 0 ? FIRST.prompt : `다음 글의 내용과 같은 것을 고르십시오. (${index + 1})`,
  options: index === 0 ? FIRST.options : ['도서관은 주말에 문을 닫습니다.', '도서관은 매일 아홉 시에 문을 엽니다.', '책은 두 권까지 빌릴 수 있습니다.', '도서관에는 컴퓨터가 없습니다.'],
  correct: 1,
}))

const section = (skill, seconds) => ({ skill, position: 1, question_count: 50, duration_seconds: seconds, max_score: 100 })
const format = { code: 'topik-ii', delivery: 'paper', name: 'TOPIK II (paper)' }

function versionRow(versionId, examId, version, skill, title, seconds, unpublished, published = '2026-11-11T00:00:00.000Z') {
  return [
    `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
     VALUES (?, ?, ?, ?, 50, 100, ?, ?, ?, ?, ?, ?, ?)`,
    [versionId, examId, version, SCALE, seconds, published, unpublished, JSON.stringify({ code: `102-${skill}`, title }), JSON.stringify(format), JSON.stringify([section(skill, seconds)]), JSON.stringify({ id: 'blueprint-topik-ii', version: 1 })],
  ]
}

function contentRows(versionId, title) {
  const snapshot = {
    exam: { code: '102-reading', title },
    format,
    sections: [section('reading', 70 * 60)],
    groups: [{
      ref: 'g1', skill: 'reading', kind: 'none', body: '', media: null, position: 1,
      questions: QUESTIONS.map((question) => ({ ref: question.ref, number: question.number, type: 'mcq', prompt: question.prompt, points: 2, media: null, options: question.options.map((body, position) => ({ position: position + 1, body, media: null })) })),
    }],
  }
  const keys = Object.fromEntries(QUESTIONS.map((question) => [question.ref, { correct: question.correct, explanation: '' }]))
  return [
    ['INSERT INTO exam_version_contents (id, snapshot) VALUES (?, ?)', [versionId, JSON.stringify(snapshot)]],
    ['INSERT INTO exam_version_keys (id, keys) VALUES (?, ?)', [versionId, JSON.stringify(keys)]],
    ['INSERT INTO exam_version_transcripts (id, transcripts) VALUES (?, ?)', [versionId, '{}']],
    ...QUESTIONS.map((question) => ['INSERT INTO exam_version_index (id, version_id, ref, number, skill, group_ref, type, points) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [`${versionId}:${question.ref}`, versionId, question.ref, question.number, 'reading', 'g1', 'mcq', 2]]),
  ]
}

/** One attempt with its answers; a closed one also gets its graded result (as the device stores it after grading). */
function attemptRows({ attemptId, versionId, mode, skill, status, started, closedMs, answered, correct, userId }) {
  const startedAt = new Date(started).toISOString()
  const closedAt = closedMs === null ? null : new Date(Date.parse(startedAt) + closedMs).toISOString()
  const deadline = mode === 'mock' ? new Date(Date.parse(startedAt) + 70 * 60 * 1000).toISOString() : null
  const rows = [[
    'INSERT INTO exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at, assignment_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)',
    [attemptId, userId, versionId, mode, skill, status, startedAt, deadline, closedAt, closedAt ?? startedAt],
  ]]
  const perQuestion = closedMs === null ? 30000 : Math.round(closedMs / Math.max(answered, 1))
  const detail = []
  for (const question of skill === 'listening' ? [] : QUESTIONS) {
    const isAnswered = question.number <= answered
    const isCorrect = question.number <= correct
    const choice = isCorrect ? question.correct : 2
    if (isAnswered) {
      rows.push(['INSERT INTO exam_attempt_answers (id, attempt_id, user_id, question_ref, answer, time_ms, checked_at, is_correct, saved_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
        `${attemptId}:${question.ref}`, attemptId, userId, question.ref, JSON.stringify(choice), perQuestion, mode === 'practice' ? startedAt : null, mode === 'practice' ? (isCorrect ? 1 : 0) : null, startedAt,
      ]])
    }
    detail.push({ ref: question.ref, number: question.number, skill: 'reading', answer: isAnswered ? choice : null, answered: isAnswered, correct: isAnswered && isCorrect, points: 2, awarded: isAnswered && isCorrect ? 2 : 0, time_ms: isAnswered ? perQuestion : 0 })
  }
  if (closedAt !== null) {
    const score = correct * 2
    const sections = [{ skill: skill ?? 'reading', score, max_score: 100, correct, total: 50, answered, time_ms: closedMs }]
    rows.push(['INSERT INTO exam_results (id, user_id, scale_id, total_score, max_score, correct_count, answered_count, question_count, level, duration_ms, section_scores, detail, graded_at) VALUES (?, ?, ?, ?, 100, ?, ?, 50, NULL, ?, ?, ?, ?)', [
      attemptId, userId, SCALE, score, correct, answered, closedMs, JSON.stringify(sections), JSON.stringify(detail), closedAt,
    ]])
  }
  return rows
}

/** The seed's statements, in order. `now` (ms) anchors the running attempts; `idle` leaves them out (the exam page before an attempt starts, reference 04). */
export function examDesignSeed(userId, now = Date.now(), { idle = false } = {}) {
  const readingTitle = 'TOPIK II 제102회 읽기'
  const statements = [
    ['INSERT INTO exam_formats (id, code, delivery, name) VALUES (?, ?, ?, ?)', [FORMAT, format.code, format.delivery, format.name]],
    ['INSERT INTO exam_scoring_scales (id, blueprint_id, version) VALUES (?, ?, 1)', [SCALE, 'blueprint-topik-ii']],
    ...[[3, 120], [4, 150], [5, 190], [6, 230]].map(([level, min]) => ['INSERT INTO exam_scoring_bands (id, scale_id, level, min_total) VALUES (?, ?, ?, ?)', [`${SCALE}:${level}`, SCALE, level, min]]),
    ['INSERT INTO exams (id, vocabulary_deck_id) VALUES (?, NULL)', [READING]],
    ['INSERT INTO exams (id, vocabulary_deck_id) VALUES (?, NULL)', [LISTENING]],
    versionRow(READING_OLD, READING, 1, 'reading', readingTitle, 70 * 60, '2026-11-18T00:00:00.000Z'),
    versionRow(READING_NOW, READING, 2, 'reading', readingTitle, 70 * 60, null),
    versionRow(LISTENING_NOW, LISTENING, 1, 'listening', 'TOPIK II 제102회 듣기', 60 * 60, null, '2026-11-10T00:00:00.000Z'),
    ...contentRows(READING_OLD, readingTitle),
    ...contentRows(READING_NOW, readingTitle),
  ]
  const minute = 60 * 1000
  const attempts = [
    { attemptId: EXAM_DESIGN_IDS.old, versionId: READING_OLD, mode: 'practice', skill: 'reading', status: 'submitted', started: Date.UTC(2026, 10, 17, 0, 39, 27), closedMs: 93 * 1000, answered: 50, correct: 1 },
    { attemptId: EXAM_DESIGN_IDS.whole, versionId: READING_NOW, mode: 'mock', skill: null, status: 'submitted', started: Date.UTC(2026, 10, 20, 9, 0), closedMs: 65 * minute, answered: 40, correct: 6 },
    { attemptId: EXAM_DESIGN_IDS.expired, versionId: READING_NOW, mode: 'mock', skill: 'reading', status: 'expired', started: Date.UTC(2026, 11, 1, 15, 22), closedMs: 70 * minute, answered: 3, correct: 2 },
    { attemptId: EXAM_DESIGN_IDS.running, versionId: READING_NOW, mode: 'mock', skill: 'reading', status: 'in_progress', started: now - 18 * 1000, closedMs: null, answered: 1, correct: 1 },
    { attemptId: id('e0410'), versionId: LISTENING_NOW, mode: 'practice', skill: 'listening', status: 'submitted', started: Date.UTC(2026, 10, 25, 7, 0), closedMs: 40 * minute, answered: 0, correct: 0 },
    { attemptId: id('e0411'), versionId: LISTENING_NOW, mode: 'mock', skill: 'listening', status: 'in_progress', started: now - 5 * minute, closedMs: null, answered: 0, correct: 0 },
  ]
  for (const attempt of attempts) if (!(idle && attempt.status === 'in_progress')) statements.push(...attemptRows({ ...attempt, userId }))
  return statements
}
