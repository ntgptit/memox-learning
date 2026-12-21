import { parseAttemptSettings } from './attempt-settings'
import { type ScoringBand } from './exam-grading'
import { arrayOf, objectOf, type AttemptRow, type FormatRow, type JsonObject, type MarkRow, type ResultRow, type VersionContent, type VersionRow } from './local-exam-rows'

export function formatIdOf(version: VersionRow, formats: readonly FormatRow[]): string | null {
  return formats.find((format) => format.code === version.format.code && format.delivery === version.format.delivery)?.id ?? null
}

export const isLive = (version: VersionRow) => version.unpublishedAt === null

export function formatRecords(formats: readonly FormatRow[], versions: readonly VersionRow[], bands: readonly (ScoringBand & { scaleId: string })[]): JsonObject[] {
  return formats
    .toSorted((a, b) => a.code.localeCompare(b.code) || a.delivery.localeCompare(b.delivery))
    .flatMap((format) => {
      const live = versions.filter((version) => isLive(version) && formatIdOf(version, formats) === format.id)
      if (live.length === 0) return []
      const skills: { skill: string; position: number }[] = []
      for (const version of live) {
        for (const section of version.sections) {
          const skill = String(section.skill)
          const position = Number(section.position ?? 0)
          const known = skills.find((entry) => entry.skill === skill)
          if (known === undefined) skills.push({ skill, position })
          else known.position = Math.min(known.position, position)
        }
      }
      const scales = new Set(live.map((version) => version.scaleId))
      const levels = bands.filter((band) => scales.has(band.scaleId) && band.level > 0).map((band) => band.level)
      return [{
        id: format.id,
        code: format.code,
        delivery: format.delivery,
        name: format.name,
        skills: skills.toSorted((a, b) => a.position - b.position).map((entry) => entry.skill),
        level_min: levels.length === 0 ? null : Math.min(...levels),
        level_max: levels.length === 0 ? null : Math.max(...levels),
        exam_count: live.length,
      }]
    })
}

export interface HistoryEntry {
  attempt: AttemptRow
  version: VersionRow
  result: ResultRow | null
  answered: number
  questionCount: number
}

export function publishedRecords(
  formatId: string,
  versions: readonly VersionRow[],
  formats: readonly FormatRow[],
  history: readonly HistoryEntry[],
  features: (version: VersionRow) => JsonObject,
): JsonObject[] {
  return versions
    .filter((version) => isLive(version) && formatIdOf(version, formats) === formatId)
    .toSorted((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id))
    .map((version) => {
      const mine = history.filter((entry) => entry.version.examId === version.examId)
      const best = mine
        .filter((entry) => entry.attempt.mode === 'mock' && entry.attempt.skill === null && entry.result !== null)
        .toSorted((a, b) => (b.result?.totalScore ?? 0) - (a.result?.totalScore ?? 0) || (b.attempt.submittedAt ?? '').localeCompare(a.attempt.submittedAt ?? ''))[0]
      return {
        exam_id: version.examId,
        version_id: version.id,
        version: version.version,
        code: version.exam.code,
        title: version.exam.title,
        kind: version.exam.kind ?? 'test',
        published_at: version.publishedAt,
        sections: version.sections,
        features: features(version),
        question_count: version.totalQuestions,
        my_attempts: mine.length,
        my_best_score: best?.result?.totalScore ?? null,
        my_best_max: best?.result?.maxScore ?? null,
        my_open_attempts: mine.filter((entry) => entry.attempt.status === 'in_progress').length,
      }
    })
}

export function attemptRecord(entry: HistoryEntry, formats: readonly FormatRow[], scaleVersions: ReadonlyMap<string, number>): JsonObject {
  const { attempt, version, result } = entry
  return {
    attempt_id: attempt.id,
    exam_id: version.examId,
    exam_code: version.exam.code,
    exam_title: version.exam.title,
    format_id: formatIdOf(version, formats),
    format_code: version.format.code,
    version_id: version.id,
    version: version.version,
    is_current_version: isLive(version),
    mode: attempt.mode,
    skill: attempt.skill,
    status: attempt.status,
    started_at: attempt.startedAt,
    deadline_at: attempt.deadlineAt,
    submitted_at: attempt.submittedAt,
    received_at: attempt.receivedAt ?? null,
    total_score: result?.totalScore ?? null,
    max_score: result?.maxScore ?? null,
    correct_count: result?.correctCount ?? null,
    answered_count: result?.answeredCount ?? entry.answered,
    question_count: result?.questionCount ?? entry.questionCount,
    level: result?.level ?? null,
    duration_ms: result?.durationMs ?? null,
    blueprint_version: version.blueprintVersion,
    scale_version: scaleVersions.get(version.scaleId) ?? null,
    practice_time_left_ms: practiceTimeLeftMs(attempt, version),
  }
}

function practiceTimeLeftMs(attempt: AttemptRow, version: VersionRow): number | null {
  if (attempt.mode !== 'practice' || attempt.status !== 'in_progress' || parseAttemptSettings(attempt.settings ?? null)?.practice?.timed !== true) return null
  const limitMs = version.sections
    .filter((section) => attempt.skill === null || section.skill === attempt.skill)
    .reduce((total, section) => total + Number(section.duration_seconds ?? 0) * 1000, 0)
  return limitMs - (attempt.activeMs ?? 0)
}

export interface AttemptFilter {
  formatId?: string
  examId?: string
  state?: 'open' | 'closed'
  limit?: number
}

export function filterHistory(history: readonly HistoryEntry[], formats: readonly FormatRow[], filter: AttemptFilter): { entries: HistoryEntry[]; total: number } {
  const matching = history
    .filter((entry) => filter.formatId === undefined || formatIdOf(entry.version, formats) === filter.formatId)
    .filter((entry) => filter.examId === undefined || entry.version.examId === filter.examId)
    .filter((entry) => filter.state === undefined || (filter.state === 'open') === (entry.attempt.status === 'in_progress'))
    .toSorted((a, b) => b.attempt.startedAt.localeCompare(a.attempt.startedAt) || a.attempt.id.localeCompare(b.attempt.id))
  return { entries: matching.slice(0, Math.min(Math.max(filter.limit ?? 100, 1), 100)), total: matching.length }
}

export function progressRecords(history: readonly HistoryEntry[], formats: readonly FormatRow[], formatId: string, scaleVersions: ReadonlyMap<string, number>): JsonObject[] {
  return history
    .filter((entry) => entry.attempt.mode === 'mock' && entry.attempt.skill === null && entry.result !== null && formatIdOf(entry.version, formats) === formatId)
    .toSorted((a, b) => (b.attempt.submittedAt ?? '').localeCompare(a.attempt.submittedAt ?? ''))
    .slice(0, 50)
    .reverse()
    .map((entry) => ({
      attempt_id: entry.attempt.id,
      exam_code: entry.version.exam.code,
      exam_title: entry.version.exam.title,
      submitted_at: entry.attempt.submittedAt,
      total_score: entry.result?.totalScore ?? 0,
      max_score: entry.result?.maxScore ?? 0,
      level: entry.result?.level ?? null,
      sections: entry.result?.sectionScores ?? [],
      blueprint_version: entry.version.blueprintVersion,
      scale_version: scaleVersions.get(entry.version.scaleId) ?? null,
    }))
}

export function reviewAttempt(history: readonly HistoryEntry[], versionId: string, skill: string): string | null {
  return (
    history
      .filter((entry) => entry.version.id === versionId && entry.attempt.status !== 'in_progress' && (entry.attempt.skill === null || entry.attempt.skill === skill))
      .toSorted((a, b) => (b.attempt.submittedAt ?? '').localeCompare(a.attempt.submittedAt ?? ''))[0]?.attempt.id ?? null
  )
}

export function markRecords(input: {
  examId: string
  versions: readonly VersionRow[]
  marks: readonly MarkRow[]
  history: readonly HistoryEntry[]
  questionOf: (versionId: string, ref: string) => { number: number; skill: string; prompt: string } | null
}): JsonObject[] {
  const { examId, versions, marks, history, questionOf } = input
  return marks
    .flatMap((mark) => {
      const version = versions.find((candidate) => candidate.id === mark.versionId && candidate.examId === examId)
      const question = version === undefined ? null : questionOf(version.id, mark.ref)
      if (version === undefined || question === null) return []
      return [{
        version_id: version.id,
        version: version.version,
        question_ref: mark.ref,
        number: question.number,
        skill: question.skill,
        prompt: question.prompt.slice(0, 160),
        bookmarked: mark.bookmarked,
        note: mark.note,
        updated_at: mark.updatedAt,
        review_attempt_id: reviewAttempt(history, version.id, question.skill),
      }]
    })
    .toSorted((a, b) => b.version - a.version || a.number - b.number)
}

export function promptOf(snapshot: JsonObject, ref: string): string {
  for (const group of arrayOf(snapshot.groups)) {
    for (const question of arrayOf(objectOf(group).questions)) {
      if (objectOf(question).ref === ref) return String(objectOf(question).prompt ?? '')
    }
  }
  return ''
}

export function versionFeatures(content: VersionContent | null, vocabularyDeckId: string | null): JsonObject {
  return {
    explanations: content !== null && Object.values(content.keys).some((key) => (key.explanation ?? '').trim() !== ''),
    transcripts: content !== null && Object.keys(content.transcripts).length > 0,
    vocabulary_deck_id: vocabularyDeckId,
  }
}
