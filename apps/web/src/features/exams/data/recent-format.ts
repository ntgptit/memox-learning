import { readPreferences, savePreference } from '@/features/preferences'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { formatIdOf } from '../domain/local-exam-server'
import { createLocalReads } from './exam-local-reads'
import { toAttempt, type AttemptRecordRow } from './exam-local-rows'
import * as sql from './statements'

export type ExamVisit = { formatId: string } | { examId: string }

export function createRecentFormat(database: SqlDatabase, userId: string) {
  const { versions, formats } = createLocalReads(database)

  async function formatOfLastAttempt(): Promise<string | null> {
    const last = (await database.getAll<AttemptRecordRow>(sql.selectExamAttempts.sql))
      .map(toAttempt)
      .toSorted((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt))[0]
    if (last === undefined) return null
    const version = (await versions()).find((candidate) => candidate.id === last.versionId)
    return version === undefined ? null : formatIdOf(version, await formats())
  }

  async function formatOfExam(examId: string): Promise<string | null> {
    const version = (await versions()).find((candidate) => candidate.examId === examId)
    return version === undefined ? null : formatIdOf(version, await formats())
  }

  return {
    async read(): Promise<string | null> {
      return (await readPreferences(database))['exam.format.last_used'] ?? (await formatOfLastAttempt())
    },

    async remember(visit: ExamVisit): Promise<string | null> {
      const formatId = 'formatId' in visit ? visit.formatId : await formatOfExam(visit.examId)
      if (formatId !== null) await savePreference(database, userId, 'exam.format.last_used', formatId)
      return formatId
    },
  }
}
