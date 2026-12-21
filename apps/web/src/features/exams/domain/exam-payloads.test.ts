import { describe, expect, it } from 'vitest'

import { audioStartSeconds, mediaIds, questionSteps } from './exam-model'
import { parseAttemptPayload, parseAttemptResult, parseCheckOutcome, parseSaveStatus } from './exam-payloads'

const group = {
  ref: 'g1', skill: 'listening', kind: 'audio', body: 'Listen.', media: { id: 'm-audio', kind: 'audio', object_path: 'm-audio.mp3' },
  questions: [
    { ref: 'q1', number: 1, type: 'mcq', prompt: 'L1?', points: 2, media: null, options: [{ position: 1, body: 'a', media: { id: 'm-pic', kind: 'image', object_path: 'm-pic.png' } }, { position: 2, body: 'b', media: null }] },
    { ref: 'q2', number: 2, type: 'fill', prompt: 'L2?', points: 2, media: null, options: [] },
  ],
}
const attempt = { id: 'a1', exam_id: 'e1', version_id: 'v1', mode: 'practice', skill: 'listening', status: 'in_progress', started_at: '2026-11-11T10:00:00Z', deadline_at: null, submitted_at: null }

describe('exam payloads', () => {
  it('reads a running attempt: only a checked answer carries its key', () => {
    const payload = parseAttemptPayload({
      attempt, server_now: '2026-11-11T10:00:05Z', exam: { code: 'mock-1', title: 'Mock 1' }, format: { code: 'topik-i' }, version: 1,
      sections: [{ skill: 'listening', position: 1, question_count: 2, duration_seconds: 60, max_score: 4 }],
      groups: [group],
      answers: [
        { ref: 'q1', answer: 1, time_ms: 5000, checked: true, is_correct: true, correct: 1, explanation: 'Because a.', transcript: 'Man: hello.' },
        { ref: 'q2', answer: 'seoul', time_ms: 100, checked: false, is_correct: null },
      ],
      marks: [{ ref: 'q2', bookmarked: true, note: '' }],
    })
    expect(payload.attempt).toMatchObject({ id: 'a1', examId: 'e1', versionId: 'v1', mode: 'practice', skill: 'listening', deadlineAt: null })
    expect(payload.sections).toEqual([{ skill: 'listening', questionCount: 2, durationSeconds: 60, maxScore: 4 }])
    expect(payload.answers[0]?.revealed).toEqual({ rightAnswer: 1, explanation: 'Because a.', transcript: 'Man: hello.' })
    expect(payload.answers[1]).toMatchObject({ answer: 'seoul', checked: false, revealed: null })
    expect(payload.groups[0]?.media).toEqual({ id: 'm-audio', kind: 'audio' })
    expect(questionSteps(payload.groups).map((step) => [step.question.number, step.group.ref])).toEqual([[1, 'g1'], [2, 'g1']])
    expect(mediaIds(payload.groups)).toEqual(['m-audio', 'm-pic'])
  })

  it('reads where a group starts in an audio file shared by the whole section, and a group of its own clip as null', () => {
    const shared = [
      { ...group, ref: 'g1', body: '[1~3] 다음을 듣고 알맞은 그림을 고르십시오.', audio_start_ms: 0 },
      { ...group, ref: 'g2', body: '[4~8] 다음을 듣고 이어질 수 있는 말을 고르십시오.', audio_start_ms: 205_000 },
    ]
    const payload = parseAttemptPayload({
      attempt, server_now: '2026-11-11T10:00:05Z', exam: { code: 'mock-1', title: 'Mock 1' },
      sections: [{ skill: 'listening', position: 1, question_count: 4, duration_seconds: 60, max_score: 8 }],
      groups: [...shared, group], answers: [], marks: [],
    })
    expect(payload.groups.map((item) => [item.ref, item.audioStartMs])).toEqual([['g1', 0], ['g2', 205_000], ['g1', null]])
    expect(payload.groups.map(audioStartSeconds)).toEqual([0, 205, undefined])
    expect(mediaIds(payload.groups)).toEqual(['m-audio', 'm-pic'])
    expect(() => parseAttemptPayload({ attempt, groups: [{ ...group, audio_start_ms: -1 }] })).toThrow()
  })

  it('reads the kind of options of a group, and infers it for a version published before it', () => {
    const base = { attempt, server_now: '2026-11-11T10:00:05Z', exam: { code: 'mock-1', title: 'Mock 1' }, sections: [], answers: [], marks: [] }
    const withKind = { ...group, format: { code: 'exam', option_style: 'image', prompt_mode: 'hidden', option_kind: 'image_text' } }
    const pictures = { ...group, format: { code: 'nghe-chon-tranh', option_style: 'image', prompt_mode: 'hidden' } }
    const texts = { ...group, format: { code: 'nghe-tra-loi', option_style: 'text', prompt_mode: 'hidden' } }
    const payload = parseAttemptPayload({ ...base, groups: [withKind, pictures, texts] })
    expect(payload.groups.map((one) => one.format?.optionKind)).toEqual(['image_text', 'image', 'text'])
    expect(() => parseAttemptPayload({ ...base, groups: [{ ...group, format: { ...withKind.format, option_kind: 'video' } }] })).toThrow()
  })

  it('reads the paper layout of a version, and a version published before it as plain', () => {
    const paper = {
      ...group,
      body: '',
      instruction: '※ [1～4] 다음을 듣고 <보기>와 같이 물음에 맞는 대답을 고르십시오.',
      example: { stem: '가: 학생이에요?\n나: ______', options: ['네, 학생이에요.', '네, 학생이 없어요.'], answer: 1 },
      format: { code: 'nghe-tra-loi', option_style: 'text', prompt_mode: 'hidden' },
      questions: [{ ...group.questions[0], prompt: '', stem_boxes: ['(가) 하나'], option_columns: 4 }],
    }
    const base = { attempt, server_now: '2026-11-11T10:00:05Z', exam: { code: 'mock-1', title: 'Mock 1' }, sections: [], answers: [], marks: [] }
    const payload = parseAttemptPayload({ ...base, groups: [paper, group] })
    expect(payload.groups[0]).toMatchObject({
      instruction: paper.instruction,
      example: { stem: '가: 학생이에요?\n나: ______', options: ['네, 학생이에요.', '네, 학생이 없어요.'], answer: 1 },
      format: { code: 'nghe-tra-loi', optionStyle: 'text', promptMode: 'hidden', optionKind: 'text' },
    })
    expect(payload.groups[0]?.questions[0]).toMatchObject({ stemBoxes: ['(가) 하나'], optionColumns: 4 })
    expect(payload.groups[1]).toMatchObject({ instruction: '', example: null, format: null })
    expect(payload.formatName).toBeNull()
    expect(parseAttemptPayload({ ...base, format: { code: 'topik-i', delivery: 'pbt', name: 'TOPIK Ⅰ' }, groups: [] }).formatName).toBe('TOPIK Ⅰ')
    expect(payload.groups[1]?.questions[0]).toMatchObject({ stemBoxes: [], optionColumns: 1 })
    expect(() => parseAttemptPayload({ ...base, groups: [{ ...paper, questions: [{ ...paper.questions[0], option_columns: 3 }] }] })).toThrow()
  })

  it('refuses a payload it does not understand instead of half-rendering it', () => {
    expect(() => parseAttemptPayload({ attempt, groups: [{ ...group, kind: 'video' }] })).toThrow()
    expect(() => parseAttemptPayload(null)).toThrow()
  })

  it('reads a result with each question, its key, and the transcripts by group', () => {
    const result = parseAttemptResult({
      attempt: { ...attempt, mode: 'mock', skill: null, status: 'submitted', deadline_at: '2026-11-11T10:02:30Z', submitted_at: '2026-11-11T10:01:00Z' },
      exam: { code: 'mock-1', title: 'Mock 1' }, version: 2, is_current_version: false, blueprint_version: 1, scale_version: 1,
      result: { total_score: 2, max_score: 4, correct_count: 1, answered_count: 1, question_count: 2, level: 0, duration_ms: 60000, graded_at: 'x', sections: [{ skill: 'listening', score: 2, max_score: 4, correct: 1, total: 2, answered: 1, time_ms: 5000 }] },
      questions: [
        { ref: 'q1', number: 1, skill: 'listening', answer: 1, answered: true, correct: true, points: 2, awarded: 2, time_ms: 5000, right_answer: 1, explanation: 'Because a.' },
        { ref: 'q2', number: 2, skill: 'listening', answer: null, answered: false, correct: false, points: 2, awarded: 0, time_ms: 0, right_answer: ['Seoul'], explanation: '' },
      ],
      transcripts: { g1: 'Man: hello.' }, groups: [group], marks: [],
    })
    expect(result).toMatchObject({ version: 2, isCurrentVersion: false, totalScore: 2, maxScore: 4, level: 0, durationMs: 60000 })
    expect(result.sections[0]).toEqual({ skill: 'listening', score: 2, maxScore: 4, correct: 1, total: 2, answered: 1, timeMs: 5000 })
    expect(result.questions[1]).toMatchObject({ answered: false, rightAnswer: ['Seoul'] })
    expect(result.transcripts.g1).toBe('Man: hello.')
    expect(result.levelBands).toEqual([])
  })

  it('reads the level bands of the scale when the result carries them', () => {
    const result = parseAttemptResult({
      attempt: { ...attempt, mode: 'mock', skill: null, status: 'submitted', submitted_at: '2026-11-11T10:01:00Z' },
      exam: { code: 'mock-1', title: 'Mock 1' }, version: 1, is_current_version: true, blueprint_version: 1, scale_version: 1,
      result: { total_score: 0, max_score: 4, correct_count: 0, answered_count: 0, question_count: 2, level: null, duration_ms: 0, sections: [] },
      bands: [{ level: 1, min_total: 2 }, { level: 2, min_total: 4 }],
      questions: [], transcripts: {}, groups: [group], marks: [],
    })
    expect(result.levelBands).toEqual([{ level: 1, minTotal: 2 }, { level: 2, minTotal: 4 }])
  })

  it('reads what saving and checking an answer returned', () => {
    expect(parseSaveStatus({ status: 'expired' })).toBe('expired')
    expect(() => parseSaveStatus({ status: 'whatever' })).toThrow()
    expect(parseCheckOutcome({ status: 'closed' })).toEqual({ status: 'closed' })
    expect(parseCheckOutcome({ status: 'checked', answer: 'seoul', is_correct: true, correct: ['Seoul'], explanation: '', transcript: '' })).toEqual({
      status: 'checked', answer: 'seoul', isCorrect: true, rightAnswer: ['Seoul'], explanation: '', transcript: '',
    })
  })
})
