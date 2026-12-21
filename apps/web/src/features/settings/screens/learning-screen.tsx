import { LEARNING_WINDOW_SIZES, useStudySettings } from '@/features/study'

import { LearningView } from '../ui/learning-view'
import { SettingsLoading } from '../ui/settings-loading'

import type { SettingsData } from './use-settings-data'

export function LearningScreen({ data }: { data: SettingsData }) {
  const study = useStudySettings(data.database, data.ownerId)
  if (study === null) return <SettingsLoading />
  return <LearningView settings={study.settings} synced={study.synced} windowSizes={LEARNING_WINDOW_SIZES} onShuffle={study.setShuffle} onWindowSize={study.setWindowSize} onGame={study.setGame} />
}
