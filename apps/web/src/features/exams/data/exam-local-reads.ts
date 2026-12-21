import { z } from 'zod'

import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { ScoringBand } from '../domain/exam-grading'
import type { Skill } from '../domain/exam-model'
import type { AnswerRow, FormatRow, IndexRow, MarkRow as LocalMarkRow, VersionContent } from '../domain/local-exam-server'
import { ExamNotDownloadedError, toAnswer, toVersion, type AnswerRecord, type LocalVersion, type MarkRecordRow, type VersionRecord } from './exam-local-rows'
import { listMistakeVault } from './exam-mistake-store'
import { anyJson, jsonObject, parseStoredJson, recordKeeping } from '../domain/stored-json'
import * as sql from './statements'

const answerKeys = recordKeeping(
  z.looseObject({
    correct: anyJson.optional(),
    explanation: z.string().optional().catch(undefined),
    points: z.number().optional().catch(undefined),
    type: z.string().optional().catch(undefined),
  }),
)
const transcripts = recordKeeping(z.string())

export function createLocalReads(database: SqlDatabase) {
  async function versions(): Promise<LocalVersion[]> {
    return (await database.getAll<VersionRecord>(sql.selectExamVersions.sql)).map(toVersion)
  }

  async function version(versionId: string): Promise<LocalVersion | null> {
    return (await versions()).find((candidate) => candidate.id === versionId) ?? null
  }

  async function formats(): Promise<FormatRow[]> {
    return database.getAll<FormatRow>(sql.selectExamFormats.sql)
  }

  async function bands(): Promise<(ScoringBand & { scaleId: string })[]> {
    const rows = await database.getAll<{ scale_id: string; level: number; min_total: number }>(sql.selectExamScoringBands.sql)
    return rows.map((row) => ({ scaleId: row.scale_id, level: row.level, minTotal: row.min_total }))
  }

  async function scaleVersions(): Promise<Map<string, number>> {
    const rows = await database.getAll<{ id: string; version: number }>(sql.selectExamScoringScales.sql)
    return new Map(rows.map((row) => [row.id, row.version]))
  }

  async function content(versionId: string): Promise<VersionContent | null> {
    const row = await database.getOptional<{ snapshot: string; keys: string | null; transcripts: string | null }>(sql.selectExamContent.sql, [versionId])
    if (row === null || row.keys === null) return null
    return { snapshot: parseStoredJson(jsonObject, row.snapshot, {}), keys: parseStoredJson(answerKeys, row.keys, {}), transcripts: parseStoredJson(transcripts, row.transcripts, {}) }
  }

  async function requireContent(versionId: string): Promise<VersionContent> {
    const found = await content(versionId)
    if (found === null) throw new ExamNotDownloadedError(versionId)
    return found
  }

  async function index(versionId: string): Promise<IndexRow[]> {
    const rows = await database.getAll<{ ref: string; number: number; skill: Skill; group_ref: string; type: IndexRow['type']; points: number }>(sql.selectExamVersionIndex.sql, [versionId])
    return rows.map((row) => ({ ref: row.ref, number: row.number, skill: row.skill, groupRef: row.group_ref, type: row.type, points: row.points }))
  }

  async function marks(): Promise<LocalMarkRow[]> {
    const rows = await database.getAll<MarkRecordRow>(sql.selectExamMarks.sql)
    return rows.map((row) => ({ versionId: row.version_id, ref: row.question_ref, bookmarked: row.bookmarked === 1, note: row.note, updatedAt: row.updated_at }))
  }

  async function answers(attemptId: string): Promise<AnswerRow[]> {
    return (await database.getAll<AnswerRecord>(sql.selectExamAttemptAnswers.sql, [attemptId])).map(toAnswer)
  }

  async function vocabularyDecks(): Promise<Map<string, string>> {
    const rows = await database.getAll<{ exam_id: string; deck_id: string }>(sql.selectExamVocabularyDecks.sql)
    return new Map(rows.map((row) => [row.exam_id, row.deck_id]))
  }

  async function downloaded(): Promise<Set<string>> {
    return new Set((await database.getAll<{ version_id: string }>(sql.selectDownloadedExamVersions.sql)).map((row) => row.version_id))
  }

  const mistakeVault = (userId: string) => listMistakeVault(database, userId)

  return { versions, version, formats, bands, scaleVersions, content, requireContent, index, marks, answers, vocabularyDecks, downloaded, mistakeVault }
}
