import { useCallback } from 'react'

import { useVisibleTime } from '@/shared/hooks/use-visible-time'
import { getDeviceId } from '@/shared/lib/device-id'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import { StudyDayRepository } from '../data/study-day-repository'
import type { AnswerKind } from '../domain/day-card-status'

const log = createLogger('study-time')

export interface StudyTimeTarget {
  database: SqlDatabase
  ownerId: string
  firstLanguageId: number
  secondLanguageId: number
}

export function useStudyTime(kind: AnswerKind, target: StudyTimeTarget | null): void {
  const onSegment = useCallback(
    (ms: number, endedAt: Date) => {
      if (target === null) return
      const { database, ownerId, firstLanguageId, secondLanguageId } = target
      const context = { ownerId, deviceId: getDeviceId(), now: endedAt, firstLanguageId, secondLanguageId }
      database
        .writeTransaction((transaction) => new StudyDayRepository().addStudyTime(transaction, context, kind, ms))
        .catch((error: unknown) => log.error('saving study time failed', error))
    },
    [kind, target],
  )
  useVisibleTime(onSegment, { enabled: target !== null })
}

export function useAppTime(database: SqlDatabase | null, ownerId: string | null): void {
  const onSegment = useCallback(
    (ms: number, endedAt: Date) => {
      if (database === null || ownerId === null) return
      database
        .writeTransaction((transaction) => new StudyDayRepository().addAppTime(transaction, { ownerId, deviceId: getDeviceId(), now: endedAt }, ms))
        .catch((error: unknown) => log.error('saving app time failed', error))
    },
    [database, ownerId],
  )
  useVisibleTime(onSegment, { enabled: database !== null && ownerId !== null })
}
