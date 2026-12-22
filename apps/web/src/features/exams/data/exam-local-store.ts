import type { SqlDatabase } from '@/shared/lib/sql-database'

import { capFillAnswer, examKindOf, modesOfKind, type AnswerValue, type AttemptMode, type AttemptPayload, type AttemptResult, type AttemptStatus, type Skill } from '../domain/exam-model'
import { parseAttemptSettings, serializeAttemptSettings, type AttemptSettings } from '../domain/attempt-settings'
import { parseAttemptPayload, parseAttemptResult, type CheckOutcome, type SaveStatus } from '../domain/exam-payloads'
import { attemptPayload, attemptRecord, checkAnswerAgainstKey, filterHistory, formatRecords, isGroupFullyChecked, markRecords, overviewRecord, progressRecords, promptOf, publishedRecords, questionKey, resultPayload, versionFeatures, type AttemptRow as LocalAttemptRow, type HistoryEntry, type IndexRow, type ResultRow, type VersionContent, type VersionRow } from '../domain/local-exam-server'
import type { ProgressPoint } from '../domain/result-summary'
import { toAttemptRow, toFormats, toPublished, type AttemptFilter, type AttemptRecord, type AttemptRow, type ExamFormat, type ExamHomeSummary, type PublishedExam } from './exam-catalogue'
import { parseOverview, type ExamOverview } from './exam-overview'
import { toMarks, toProgress, type MarkRow } from './exam-history'
import { closeWrites, answerWrites, movedDeadline } from './exam-local-writes'
import { serializeByKey } from './serialize-by-key'
import { createLocalReads } from './exam-local-reads'
import { readLocalReadiness } from './exam-local-readiness'
import { ASSIGNMENT_NOT_OPEN, type AssignmentStart, type AttemptRecordRow, ExamNotDownloadedError, ExamRuleError, GRACE_MS, type LocalVersion, type Write, toAttempt, toResult } from './exam-local-rows'

export { ASSIGNMENT_NOT_OPEN, ExamNotDownloadedError, ExamRuleError, type AssignmentStart } from './exam-local-rows'
import * as sql from './statements'

export async function readDownloadSize(database: SqlDatabase, versionId: string): Promise<number | null> {
  const row = await database.getOptional<{ bytes: number | null }>(sql.selectExamDownloadSize.sql, [versionId])
  return row === null ? null : Number(row.bytes ?? 0)
}

export function createLocalExamStore(database: SqlDatabase, userId: string, now: () => Date = () => new Date()) {
  const iso = () => now().toISOString()

  const reads = createLocalReads(database)
  const { versions, version, formats, bands, scaleVersions, content, requireContent, index, marks, answers, vocabularyDecks, downloaded } = reads
  const context = { reads, userId, iso }
  const closeWritesOf = (attempt: LocalAttemptRow, status: 'submitted' | 'expired') => closeWrites(context, attempt, status)
  const answerWritesOf = (attemptId: string, ref: string, answer: AnswerValue | null, timeMs: number, checked: { at: string; isCorrect: boolean } | null) => answerWrites(context, attemptId, ref, answer, timeMs, checked)
  const attemptLocks = new Map<string, Promise<unknown>>()
  const markLocks = new Map<string, Promise<unknown>>()

  const serializeAttempt = <T>(attemptId: string, work: () => Promise<T>) => serializeByKey(attemptLocks, attemptId, work)

  async function apply(writes: readonly Write[]): Promise<void> {
    if (writes.length === 0) return
    await database.writeTransaction(async (transaction) => {
      for (const [statement, parameters] of writes) await transaction.execute(statement, parameters)
    })
  }

  const overdue = (attempt: LocalAttemptRow) =>
    attempt.status === 'in_progress' && attempt.deadlineAt !== null && Date.parse(attempt.deadlineAt) + GRACE_MS < now().getTime()

  function writeAnswer(attemptId: string, ref: string, answerOf: (saved: AnswerValue | null) => AnswerValue | null, timeMs: number): Promise<SaveStatus> {
    return serializeAttempt(attemptId, async () => {
      const { attempt, question } = await questionOfRunning(attemptId, ref)
      if (attempt.status !== 'in_progress') return 'closed'
      if (overdue(attempt)) {
        await apply(await closeWritesOf(attempt, 'expired'))
        return 'expired'
      }
      if (question === undefined) throw new ExamRuleError('the question is not part of this attempt', '22023')
      const saved = (await answers(attemptId)).find((candidate) => candidate.ref === ref)
      if (saved?.checkedAt !== null && saved?.checkedAt !== undefined) return 'locked'
      await apply(await answerWritesOf(attemptId, ref, answerOf(saved?.answer ?? null), timeMs, null))
      return 'saved'
    })
  }

  const closeLocks = new Map<string, Promise<unknown>>()
  const selectAttempts = () => database.getAll<AttemptRecordRow>(sql.selectExamAttempts.sql)

  const moveDeadline = (attemptId: string, nextOf: (currentMs: number) => number) =>
    serializeAttempt(attemptId, async () => {
      const moved = movedDeadline((await selectAttempts()).find((candidate) => candidate.id === attemptId), nextOf, iso())
      await apply(moved.writes)
      return moved.deadlineAt
    })

  function closeLateAttempts(): Promise<AttemptRecordRow[]> {
    return serializeByKey(closeLocks, 'late', async () => {
      const late = (await selectAttempts()).map(toAttempt).filter(overdue)
      const ready = late.length === 0 ? new Set<string>() : await downloaded()
      const writes: Write[] = []
      for (const attempt of late.filter((candidate) => ready.has(candidate.versionId))) writes.push(...(await closeWritesOf(attempt, 'expired')))
      await apply(writes)
      return selectAttempts()
    })
  }

  async function history(): Promise<HistoryEntry[]> {
    const all = await versions()
    const rows = await closeLateAttempts()
    return rows.flatMap((row) => {
      const found = all.find((candidate) => candidate.id === row.version_id)
      if (found === undefined) return []
      const scope = row.skill
      const questionCount = found.sections
        .filter((section) => scope === null || section.skill === scope)
        .reduce((sum, section) => sum + Number(section.question_count ?? 0), 0)
      return [{ attempt: toAttempt(row), version: found, result: toResult(row), answered: row.answered, questionCount }]
    })
  }

  async function attemptOf(attemptId: string): Promise<{ attempt: LocalAttemptRow; result: ResultRow | null; version: LocalVersion }> {
    const entry = (await history()).find((candidate) => candidate.attempt.id === attemptId)
    if (entry === undefined) throw new ExamRuleError('unknown attempt', '22023')
    return { attempt: entry.attempt, result: entry.result, version: entry.version as LocalVersion }
  }

  const featuresOf = async () => {
    const decks = await vocabularyDecks()
    const contents = new Map<string, VersionContent | null>()
    for (const versionId of await downloaded()) contents.set(versionId, await content(versionId))
    return (versionRow: VersionRow) => versionFeatures(contents.get(versionRow.id) ?? null, decks.get(versionRow.examId) ?? null)
  }

  async function payloadOf(attemptId: string): Promise<AttemptPayload> {
    const { attempt, version: found } = await attemptOf(attemptId)
    return parseAttemptPayload(
      attemptPayload({
        attempt,
        version: found,
        content: await requireContent(found.id),
        index: await index(found.id),
        answers: await answers(attemptId),
        marks: await marks(),
        now: iso(),
      }),
    )
  }

  async function questionOfRunning(attemptId: string, ref: string) {
    const { attempt } = await attemptOf(attemptId)
    const rows = await index(attempt.versionId)
    if (rows.length === 0) throw new ExamNotDownloadedError(attempt.versionId)
    const question = rows.find((candidate) => candidate.ref === ref && (attempt.skill === null || candidate.skill === attempt.skill))
    return { attempt, question }
  }

  return {
    async listFormats(): Promise<ExamFormat[]> {
      return toFormats(formatRecords(await formats(), await versions(), await bands()))
    },

    async listPublished(formatId: string): Promise<PublishedExam[]> {
      return toPublished(publishedRecords(formatId, await versions(), await formats(), await history(), await featuresOf()))
    },

    async listMyAttempts(filter: AttemptFilter = {}): Promise<AttemptRow[]> {
      const [all, known, scales] = await Promise.all([history(), formats(), scaleVersions()])
      return filterHistory(all, known, filter).entries.map((entry) => toAttemptRow(attemptRecord(entry, known, scales) as unknown as AttemptRecord, { examId: '', examTitle: '' }))
    },

    async readHomeSummary(): Promise<ExamHomeSummary> {
      const [all, known, scales, examFormats] = await Promise.all([history(), formats(), scaleVersions(), this.listFormats()])
      const open = filterHistory(all, known, { state: 'open', limit: 1 })
      const closed = filterHistory(all, known, { state: 'closed', limit: 1 })
      const running = open.entries[0]
      return {
        running: running === undefined ? null : toAttemptRow(attemptRecord(running, known, scales) as unknown as AttemptRecord, { examId: '', examTitle: '' }),
        openExamCount: examFormats.reduce((sum, format) => sum + format.examCount, 0),
        closedAttemptCount: closed.total,
      }
    },

    async getProgress(formatId: string): Promise<ProgressPoint[]> {
      return toProgress(progressRecords(await history(), await formats(), formatId, await scaleVersions()))
    },

    readReadiness: (formatIds: readonly string[]) => readLocalReadiness({ history, formats, bands, content }, formatIds),

    async getOverview(examId: string): Promise<ExamOverview | null> {
      return parseOverview(overviewRecord({ examId, versions: await versions(), formats: await formats(), history: await history(), marks: await marks(), features: await featuresOf() }))
    },

    async listMyMarks(examId: string): Promise<MarkRow[]> {
      const all = await versions()
      const indexes = new Map<string, IndexRow[]>()
      const snapshots = new Map<string, VersionContent | null>()
      for (const candidate of all.filter((v) => v.examId === examId)) {
        indexes.set(candidate.id, await index(candidate.id))
        snapshots.set(candidate.id, await content(candidate.id))
      }
      return toMarks(
        markRecords({
          examId,
          versions: all,
          marks: await marks(),
          history: await history(),
          questionOf: (versionId, ref) => {
            const question = indexes.get(versionId)?.find((candidate) => candidate.ref === ref)
            if (question === undefined) return null
            const snapshot = snapshots.get(versionId)?.snapshot
            return { number: question.number, skill: question.skill, prompt: snapshot === undefined ? '' : promptOf(snapshot, ref) }
          },
        }),
      )
    },

    async startAttempt(versionId: string, mode: AttemptMode, skill: Skill | null, assignment?: AssignmentStart, settings?: AttemptSettings): Promise<AttemptPayload> {
      if (mode === 'practice' && skill === null) throw new ExamRuleError('a practice attempt covers one section', '22023')
      if (assignment !== undefined && skill !== null && mode === 'mock') throw new ExamRuleError('an assigned mock attempt covers the whole exam', '22023')
      if (assignment !== undefined && assignment.mode !== mode) throw new ExamRuleError('the assignment sets the mode of its attempts', '22023')
      const found = await version(versionId)
      if (found === null) throw new ExamRuleError('unknown exam version', '22023')
      await requireContent(versionId)
      if (skill !== null && !(await index(versionId)).some((question) => question.skill === skill)) throw new ExamRuleError('the exam has no such section', '22023')
      await history()
      const assignmentId = assignment?.id ?? null
      const opened = await database.writeTransaction(async (transaction) => {
        const [running] = await transaction.getAll<{ id: string }>(sql.selectRunningExamAttempt.sql, [userId, versionId, mode, skill, assignmentId])
        if (running !== undefined) return { id: running.id, resumed: true }
        if (assignment === undefined && found.unpublishedAt !== null) throw new ExamRuleError('this exam is closed for new attempts')
        if (assignment === undefined && !modesOfKind(examKindOf(found.exam.kind)).includes(mode)) throw new ExamRuleError('this exam is not taken in this mode')
        const opensAt = assignment?.opensAt ?? null
        if (opensAt !== null && Date.parse(opensAt) > (assignment?.serverNow ?? now()).getTime()) {
          throw new ExamRuleError('the assignment is not open yet', ASSIGNMENT_NOT_OPEN)
        }
        const id = assignment?.attemptId ?? crypto.randomUUID()
        const startedAt = iso()
        const seconds = skill === null ? found.totalSeconds : found.sections.filter((section) => section.skill === skill).reduce((sum, section) => sum + Number(section.duration_seconds ?? 0), 0)
        const deadlineAt = mode === 'mock' ? new Date(now().getTime() + seconds * 1000).toISOString() : null
        await transaction.execute(sql.insertExamAttempt.sql, [id, userId, versionId, mode, skill, startedAt, deadlineAt, assignmentId, settings === undefined ? null : serializeAttemptSettings(settings)])
        return { id, resumed: false }
      })
      return { ...(await payloadOf(opened.id)), resumed: opened.resumed }
    },

    async getAttempt(attemptId: string): Promise<AttemptPayload> {
      return payloadOf(attemptId)
    },

    saveAnswer: (attemptId: string, ref: string, answer: AnswerValue | null, timeMs: number): Promise<SaveStatus> => writeAnswer(attemptId, ref, () => capFillAnswer(answer), timeMs),

    saveAnswerTime: (attemptId: string, ref: string, timeMs: number): Promise<SaveStatus> => writeAnswer(attemptId, ref, (saved) => saved, timeMs),

    checkAnswer(attemptId: string, ref: string, answer: AnswerValue, timeMs: number): Promise<CheckOutcome> {
      return serializeAttempt(attemptId, async () => {
        const { attempt, question } = await questionOfRunning(attemptId, ref)
        if (attempt.mode !== 'practice') throw new ExamRuleError('answers of a mock attempt are graded when it is submitted')
        if (parseAttemptSettings(attempt.settings ?? null)?.practice?.checkEach === false) throw new ExamRuleError('this practice attempt does not check each answer')
        if (attempt.status !== 'in_progress') return { status: 'closed' }
        if (question === undefined) throw new ExamRuleError('the question is not part of this attempt', '22023')
        const versionContent = await requireContent(attempt.versionId)
        const capped = capFillAnswer(answer)
        const savedAnswers = await answers(attemptId)
        const saved = savedAnswers.find((candidate) => candidate.ref === ref)
        let given = capped
        let isCorrect: boolean
        if (saved?.checkedAt !== null && saved?.checkedAt !== undefined) {
          given = saved.answer ?? capped
          isCorrect = saved.isCorrect === true
        } else {
          isCorrect = checkAnswerAgainstKey(versionContent, question, capped)
          await apply(await answerWritesOf(attemptId, ref, capped, timeMs, { at: iso(), isCorrect }))
        }
        const checkedRefs = new Set(savedAnswers.filter((candidate) => candidate.checkedAt !== null).map((candidate) => candidate.ref))
        checkedRefs.add(ref)
        const key = questionKey(versionContent, question, isGroupFullyChecked(await index(attempt.versionId), checkedRefs, question.groupRef))
        return {
          status: 'checked',
          answer: given,
          isCorrect,
          rightAnswer: key.correct as number | string[],
          explanation: key.explanation,
          transcript: key.transcript,
        }
      })
    },

    submitAttempt(attemptId: string): Promise<AttemptStatus> {
      return serializeAttempt(attemptId, async () => {
        const { attempt } = await attemptOf(attemptId)
        if (attempt.status !== 'in_progress') return attempt.status
        const status = overdue(attempt) ? 'expired' : 'submitted'
        await apply(await closeWritesOf(attempt, status))
        return status
      })
    },

    extendDeadline(attemptId: string, deltaMs: number): Promise<string | null> {
      if (deltaMs <= 0) return Promise.resolve(null)
      return moveDeadline(attemptId, (current) => current + deltaMs)
    },

    raiseDeadline(attemptId: string, deadlineAt: string): Promise<string | null> {
      const target = Date.parse(deadlineAt)
      return moveDeadline(attemptId, (current) => (Number.isFinite(target) ? Math.max(current, target) : current))
    },

    async saveActiveTime(attemptId: string, activeMs: number): Promise<void> {
      await apply([[sql.updateExamAttemptActiveTime.sql, [attemptId, Math.max(0, Math.round(activeMs))]]])
    },

    saveResumeState(attemptId: string, lastQuestionRef: string | null, audioPositions: Record<string, number>): Promise<void> {
      return serializeAttempt(attemptId, async () => {
        const cleanPositions = Object.keys(audioPositions).length === 0 ? null : JSON.stringify(audioPositions)
        await apply([[sql.updateExamAttemptResume.sql, [lastQuestionRef, cleanPositions, iso(), attemptId]]])
      })
    },

    discardAttempt(attemptId: string): Promise<void> {
      return serializeAttempt(attemptId, async () => {
        const found = (await selectAttempts()).find((candidate) => candidate.id === attemptId)
        if (found === undefined) throw new ExamRuleError('unknown attempt', '22023')
        if (found.status !== 'in_progress') throw new ExamRuleError('a closed attempt is kept')
        if (found.assignment_status === 'counted') throw new ExamRuleError('a counted assignment attempt is kept')
        await database.writeTransaction(async (transaction) => {
          await transaction.execute(sql.deleteExamAttemptAnswers.sql, [attemptId])
          await transaction.execute(sql.deleteExamAttempt.sql, [attemptId])
        })
      })
    },

    async getResult(attemptId: string): Promise<AttemptResult> {
      const { attempt, result, version: found } = await attemptOf(attemptId)
      if (attempt.status === 'in_progress' || result === null) throw new ExamRuleError('the attempt is not closed yet')
      return parseAttemptResult(
        resultPayload({
          attempt,
          result,
          version: found,
          scaleVersion: (await scaleVersions()).get(found.scaleId) ?? 1,
          bands: (await bands()).filter((band) => band.scaleId === found.scaleId),
          content: await requireContent(found.id),
          index: await index(found.id),
          marks: await marks(),
        }),
      )
    },

    setMark(versionId: string, ref: string, bookmarked: boolean, note: string): Promise<void> {
      return serializeByKey(markLocks, `${versionId}:${ref}`, async () => {
        const attempted = (await history()).some((entry) => entry.attempt.versionId === versionId)
        const known = (await index(versionId)).some((question) => question.ref === ref)
        if (!attempted || !known) throw new ExamRuleError('unknown question', '22023')
        const id = `${userId}:${versionId}:${ref}`
        const text = note.trim()
        const existing = (await marks()).find((mark) => mark.versionId === versionId && mark.ref === ref)
        await database.writeTransaction(async (transaction) => {
          if (!bookmarked && text === '') {
            if (existing !== undefined) await transaction.execute(sql.deleteExamMark.sql, [id])
            return
          }
          if (existing === undefined) await transaction.execute(sql.insertExamMark.sql, [id, userId, versionId, ref, bookmarked ? 1 : 0, text, iso()])
          else await transaction.execute(sql.updateExamMark.sql, [id, bookmarked ? 1 : 0, text, iso()])
        })
      })
    },

    async isDownloaded(versionId: string): Promise<boolean> {
      return (await downloaded()).has(versionId)
    },
  }
}

export type LocalExamStore = ReturnType<typeof createLocalExamStore>

