import { useIntl } from 'react-intl'

import { DEFAULT_RECALL_TIMER_SECONDS, FILL_SEPARATOR_CHOICES, RECALL_TIMER_CHOICES, readSpeechLanguages, SPEECH_LANGUAGE_TABLES } from '@/features/preferences'
import { DEFAULT_SINGLE_GAME_SELECTION, SINGLE_GAME_SELECTIONS } from '@/features/srs'
import { fillCaseSensitive } from '@/features/study'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { languageDisplayName } from '@/shared/lib/language-name'

import { PracticeView } from '../ui/practice-view'
import { SettingsLoading } from '../ui/settings-loading'

import type { SettingsData } from './use-settings-data'

const baseCode = (code: string) => code.toLowerCase().split(/[-_]/)[0] ?? code

export function PracticeScreen({ data }: { data: SettingsData }) {
  const { locale } = useIntl()
  const languages = useLiveRead(data.database, readSpeechLanguages, SPEECH_LANGUAGE_TABLES)
  const values = data.values
  if (values === null || languages.status !== 'ready') return <SettingsLoading />
  const recall = values['game.recall.timer_seconds'] ?? DEFAULT_RECALL_TIMER_SECONDS
  const caseByLanguage = values['game.fill.case_sensitive']
  return (
    <PracticeView
      singleGame={values['game.single.selection_mode'] ?? DEFAULT_SINGLE_GAME_SELECTION}
      singleGameChoices={SINGLE_GAME_SELECTIONS}
      recallSeconds={recall}
      recallChoices={[...new Set([...RECALL_TIMER_CHOICES, recall])].sort((a, b) => a - b)}
      separators={values['game.fill.separators']}
      separatorChoices={FILL_SEPARATOR_CHOICES}
      languages={languages.data.map((language) => ({ code: language.code, name: languageDisplayName(language.code, locale, language.name), caseSensitive: fillCaseSensitive(language.code, caseByLanguage) }))}
      onSingleGame={(selection) => data.save('game.single.selection_mode', selection)}
      onRecallSeconds={(seconds) => data.save('game.recall.timer_seconds', seconds)}
      onSeparators={(separators) => data.save('game.fill.separators', separators)}
      onCaseSensitive={(code, on) => data.save('game.fill.case_sensitive', { ...caseByLanguage, [baseCode(code)]: on })}
    />
  )
}
