import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { RightAnswer } from '../domain/exam-model'
import { parseExamGroups } from '../domain/exam-payloads'
import { scopeGroups, type Json } from '../domain/local-exam-rows'
import type { DownloadedExamSource, QuestionKey } from '../domain/micro-sprint'
import { createLocalReads } from './exam-local-reads'

function rightAnswerOf(correct: Json | undefined): RightAnswer | null {
  if (typeof correct === 'number') return correct
  if (Array.isArray(correct) && correct.every((value) => typeof value === 'string')) return correct as string[]
  return null
}

export async function readDownloadedExamSources(db: SqlDatabase): Promise<DownloadedExamSource[]> {
  const reads = createLocalReads(db)
  const ready = await reads.downloaded()
  const sources: DownloadedExamSource[] = []
  for (const version of await reads.versions()) {
    if (!ready.has(version.id)) continue
    const content = await reads.content(version.id)
    if (content === null) continue
    let groups
    try {
      groups = parseExamGroups(scopeGroups(content.snapshot, null))
    } catch {
      continue
    }
    const keys: Record<string, QuestionKey> = {}
    for (const [ref, key] of Object.entries(content.keys)) {
      const rightAnswer = rightAnswerOf(key.correct)
      if (rightAnswer !== null) keys[ref] = { rightAnswer, explanation: key.explanation ?? '' }
    }
    sources.push({ versionId: version.id, examId: version.examId, examTitle: version.exam.title, groups, keys, transcripts: content.transcripts })
  }
  return sources
}
