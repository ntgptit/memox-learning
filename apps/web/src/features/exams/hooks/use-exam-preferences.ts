import { useCallback, useEffect } from 'react'

import { useAuth } from '@/features/auth'
import { PREFERENCE_TABLES, readPreferences, savePreference, type PreferenceValues } from '@/features/preferences'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { createLogger } from '@/shared/logging/logger'

import type { AttemptMode } from '../domain/exam-model'
import { takeLegacyRoomSettings } from '../data/legacy-room-settings'

const log = createLogger('exam-preferences')

export interface ExamPreferences {
  audioAutoplay: boolean
  audioRate: number
  startMode: AttemptMode | null
  practiceTimed: boolean | null
  practiceAutoSubmit: boolean | null
  practiceCheckEach: boolean | null
  strictAudio: boolean
  autoAdvance: boolean
}

const DEFAULTS: ExamPreferences = {
  audioAutoplay: true,
  audioRate: 1,
  startMode: null,
  practiceTimed: null,
  practiceAutoSubmit: null,
  practiceCheckEach: null,
  strictAudio: false,
  autoAdvance: false,
}

export type ExamPreferenceKey =
  | 'exam.audio_autoplay'
  | 'exam.audio_rate'
  | 'exam.start.mode'
  | 'exam.practice.timed'
  | 'exam.practice.auto_submit'
  | 'exam.practice.check_each'
  | 'exam.strict_audio'
  | 'exam.auto_advance'

export type SaveExamPreference = <K extends ExamPreferenceKey>(key: K, value: PreferenceValues[K]) => void

function examPreferencesOf(values: PreferenceValues): ExamPreferences {
  return {
    audioAutoplay: values['exam.audio_autoplay'],
    audioRate: values['exam.audio_rate'],
    startMode: values['exam.start.mode'],
    practiceTimed: values['exam.practice.timed'],
    practiceAutoSubmit: values['exam.practice.auto_submit'],
    practiceCheckEach: values['exam.practice.check_each'],
    strictAudio: values['exam.strict_audio'],
    autoAdvance: values['exam.auto_advance'],
  }
}

export function useExamPreferences(): { preferences: ExamPreferences; ready: boolean; save: SaveExamPreference } {
  const database = useLocalDatabase()
  const { state } = useAuth()
  const ownerId = state.status === 'signedIn' ? state.session.user.id : null
  const read = useLiveRead(database, readPreferences, PREFERENCE_TABLES)
  const values = read.status === 'ready' ? read.data : null

  const save = useCallback<SaveExamPreference>(
    (key, value) => {
      if (database === null || ownerId === null) return
      savePreference(database, ownerId, key, value).catch((error: unknown) => log.warn('saving an exam option failed', error))
    },
    [database, ownerId],
  )

  const ready = values !== null && ownerId !== null
  useEffect(() => {
    if (!ready) return
    const legacy = takeLegacyRoomSettings()
    if (legacy?.strictAudio === true) save('exam.strict_audio', true)
    if (legacy?.autoAdvance === true) save('exam.auto_advance', true)
  }, [ready, save])

  return { preferences: values === null ? DEFAULTS : examPreferencesOf(values), ready: values !== null, save }
}
