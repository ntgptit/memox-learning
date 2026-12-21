import { useLiveRead, type TableChangeSource } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import { readStudySettings, STUDY_SETTINGS_TABLES } from '../data/study-settings-reader'
import { LastGameError, StudySettingsRepository } from '../data/study-settings-repository'
import type { NewLearningStep } from '../domain/new-learning-flow'

const log = createLogger('study-settings')

export function useStudySettings(database: (SqlDatabase & TableChangeSource) | null, ownerId: string) {
  const t = useT()
  const toast = useToast()
  const read = useLiveRead(database, (db) => readStudySettings(db, ownerId), STUDY_SETTINGS_TABLES)
  if (read.status !== 'ready' || database === null) return null

  const repository = new StudySettingsRepository(database)
  const save = (change: Promise<void>) =>
    void change.catch((error: unknown) => {
      if (error instanceof LastGameError) return toast.add({ title: t('settings.study.lastGame'), type: 'error' })
      log.error('saving a study setting failed', error)
      toast.add({ title: t('settings.study.saveFailed'), type: 'error', priority: 'high' })
    })
  return {
    settings: read.data.settings,
    synced: read.data.synced,
    setShuffle: (checked: boolean) => save(repository.setShuffleCards(ownerId, checked)),
    setWindowSize: (size: number) => save(repository.setWindowSize(ownerId, size)),
    setGame: (step: NewLearningStep, checked: boolean) => save(repository.setGameEnabled(step, checked)),
  }
}
