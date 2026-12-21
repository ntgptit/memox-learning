import { useCallback } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

import { deleteExamTarget, EXAM_TARGET_TABLES, listExamTargets, saveExamTarget, type ExamTargetInput } from '../data/exam-mistake-store'
import type { ExamTarget } from '../domain/readiness'

export interface ExamTargets {
  status: 'loading' | 'error' | 'ready'
  targets: readonly ExamTarget[]
  targetOf: (formatId: string) => ExamTarget | null
  save: (input: ExamTargetInput) => Promise<ExamTarget | null>
  remove: (targetId: string) => Promise<void>
}

const NO_TARGETS: readonly ExamTarget[] = []

export function useExamTargets(): ExamTargets {
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null
  const load = useCallback((db: LocalDatabase) => (userId === null ? Promise.resolve([]) : listExamTargets(db, userId)), [userId])
  const read = useLiveRead(userId === null ? null : database, load, EXAM_TARGET_TABLES, 100, userId)
  const targets = read.status === 'ready' ? read.data : NO_TARGETS

  const targetOf = useCallback((formatId: string) => targets.find((target) => target.formatId === formatId) ?? null, [targets])
  const save = useCallback(
    async (input: ExamTargetInput) => {
      if (database === null || userId === null) return null
      return saveExamTarget(database, userId, input)
    },
    [database, userId],
  )
  const remove = useCallback(
    async (targetId: string) => {
      if (database === null || userId === null) return
      await deleteExamTarget(database, userId, targetId)
    },
    [database, userId],
  )

  return { status: userId === null ? 'loading' : read.status, targets, targetOf, save, remove }
}
