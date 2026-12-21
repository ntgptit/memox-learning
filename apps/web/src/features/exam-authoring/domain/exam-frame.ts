export const FRAME_COUNT_MAX = 500
export const FRAME_MINUTES_MAX = 1440
export const FRAME_SCORE_MAX = 10000
export const FRAME_FIRST_MAX = 1000
export const FRAME_LEVEL_MAX = 20
export const FRAME_EDITION_MAX = 40
export const FRAME_NOTE_MAX = 500

export type FrameStatus = 'draft' | 'active' | 'retired'
export type FrameSkill = 'listening' | 'reading'

export interface FrameBand {
  level: number
  minTotal: number
}

export interface ExamFrame {
  id: string
  formatId: string
  formatCode: string
  formatName: string
  delivery: string
  typeName: string | null
  levelName: string | null
  version: number
  status: FrameStatus
  edition: string | null
  effectiveFrom: string | null
  regulationNote: string
  skill: FrameSkill
  questionCount: number
  durationSeconds: number
  maxScore: number
  firstNumber: number
  points: number[] | null
  bands: FrameBand[]
  sectionId: string | null
  groupCount: number
  consistent: boolean
  examCount: number
  publishedCount: number
}

export interface ExamFrameDraft {
  id: string | null
  status: FrameStatus | null
  formatId: string
  skill: FrameSkill
  edition: string
  effectiveFrom: string
  regulationNote: string
  questionCount: string
  minutes: string
  maxScore: string
  firstNumber: string
  points: string
  bands: { level: string; minTotal: string }[]
}

export interface ExamFrameInput {
  formatId: string | null
  skill: FrameSkill
  edition: string | null
  effectiveFrom: string | null
  regulationNote: string
  questionCount: number
  durationSeconds: number
  maxScore: number
  firstNumber: number
  points: number[] | null
  bands: FrameBand[]
}

export type ExamFrameProblem =
  | 'format_required'
  | 'edition_invalid'
  | 'note_invalid'
  | 'date_invalid'
  | 'count_invalid'
  | 'minutes_invalid'
  | 'score_invalid'
  | 'first_invalid'
  | 'points_invalid'
  | 'points_count'
  | 'points_sum'
  | 'bands_empty'
  | 'band_invalid'
  | 'bands_start'
  | 'bands_order'
  | 'bands_over'

export type ExamFrameCheck = { ok: true; input: ExamFrameInput } | { ok: false; problems: readonly ExamFrameProblem[] }

const wholeIn = (text: string, low: number, high: number): number | null => {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  return value >= low && value <= high ? value : null
}

export function parsePoints(text: string): number[] | null | 'invalid' {
  const parts = text.split(/[\s,]+/).filter((part) => part !== '')
  if (parts.length === 0) return null
  const values = parts.map((part) => wholeIn(part, 1, FRAME_SCORE_MAX))
  return values.every((value): value is number => value !== null) ? values : 'invalid'
}

export function emptyExamFrameDraft(formatId: string): ExamFrameDraft {
  return { id: null, status: null, formatId, skill: 'reading', edition: '', effectiveFrom: '', regulationNote: '', questionCount: '', minutes: '', maxScore: '', firstNumber: '1', points: '', bands: [{ level: '0', minTotal: '0' }] }
}

export function draftFromFrame(frame: ExamFrame): ExamFrameDraft {
  return {
    id: frame.id,
    status: frame.status,
    formatId: frame.formatId,
    skill: frame.skill,
    edition: frame.edition ?? '',
    effectiveFrom: frame.effectiveFrom ?? '',
    regulationNote: frame.regulationNote,
    questionCount: String(frame.questionCount),
    minutes: String(frame.durationSeconds / 60),
    maxScore: String(frame.maxScore),
    firstNumber: String(frame.firstNumber),
    points: frame.points === null ? '' : frame.points.join(' '),
    bands: frame.bands.map((band) => ({ level: String(band.level), minTotal: String(band.minTotal) })),
  }
}

function checkPoints(text: string, count: number | null, score: number | null, problems: ExamFrameProblem[]): number[] | null {
  const points = parsePoints(text)
  if (points === 'invalid') {
    problems.push('points_invalid')
    return null
  }
  if (points === null || count === null || score === null) return points
  if (points.length !== count) problems.push('points_count')
  else if (points.reduce((sum, value) => sum + value, 0) !== score) problems.push('points_sum')
  return points
}

function checkBands(rows: ExamFrameDraft['bands'], score: number | null, problems: ExamFrameProblem[]): FrameBand[] {
  if (rows.length === 0) {
    problems.push('bands_empty')
    return []
  }
  const bands = rows.map((row) => ({ level: wholeIn(row.level, 0, FRAME_LEVEL_MAX), minTotal: wholeIn(row.minTotal, 0, FRAME_SCORE_MAX) }))
  if (!bands.every((band): band is FrameBand => band.level !== null && band.minTotal !== null)) {
    problems.push('band_invalid')
    return []
  }
  const sorted = bands.toSorted((a, b) => a.level - b.level)
  if (sorted[0]?.minTotal !== 0) problems.push('bands_start')
  else if (sorted.some((band, index) => index > 0 && (band.level === sorted[index - 1]?.level || band.minTotal <= (sorted[index - 1]?.minTotal ?? 0)))) problems.push('bands_order')
  else if (score !== null && sorted.some((band) => band.minTotal > score)) problems.push('bands_over')
  return sorted
}

export function checkExamFrameDraft(draft: ExamFrameDraft): ExamFrameCheck {
  const problems: ExamFrameProblem[] = []
  if (draft.id === null && draft.formatId === '') problems.push('format_required')
  const edition = draft.edition.trim()
  if (edition.length > FRAME_EDITION_MAX) problems.push('edition_invalid')
  if (draft.regulationNote.length > FRAME_NOTE_MAX) problems.push('note_invalid')
  const date = draft.effectiveFrom.trim()
  if (date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(date)) problems.push('date_invalid')
  const count = wholeIn(draft.questionCount, 1, FRAME_COUNT_MAX)
  if (count === null) problems.push('count_invalid')
  const minutes = wholeIn(draft.minutes, 1, FRAME_MINUTES_MAX)
  if (minutes === null) problems.push('minutes_invalid')
  const score = wholeIn(draft.maxScore, 1, FRAME_SCORE_MAX)
  if (score === null) problems.push('score_invalid')
  const first = wholeIn(draft.firstNumber, 1, FRAME_FIRST_MAX)
  if (first === null) problems.push('first_invalid')
  const points = checkPoints(draft.points, count, score, problems)
  const bands = checkBands(draft.bands, score, problems)
  if (problems.length > 0 || count === null || minutes === null || score === null || first === null) return { ok: false, problems }
  return {
    ok: true,
    input: {
      formatId: draft.id === null ? draft.formatId : null,
      skill: draft.skill,
      edition: edition === '' ? null : edition,
      effectiveFrom: date === '' ? null : date,
      regulationNote: draft.regulationNote.trim(),
      questionCount: count,
      durationSeconds: minutes * 60,
      maxScore: score,
      firstNumber: first,
      points,
      bands,
    },
  }
}

export function replacedFrame(frames: readonly ExamFrame[], draft: ExamFrame): ExamFrame | undefined {
  return frames.find((one) => one.id !== draft.id && one.status === 'active' && one.formatId === draft.formatId && one.skill === draft.skill && one.edition === draft.edition)
}
