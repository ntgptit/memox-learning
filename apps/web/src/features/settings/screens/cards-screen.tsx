import { useIntl } from 'react-intl'

import { readSpeechLanguages, SPEECH_LANGUAGE_TABLES } from '@/features/preferences'
import { useCardFontControls } from '@/features/study'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { CARD_FONT_MODIFIER_DEFAULT, CARD_FONT_MODIFIER_MAX, CARD_FONT_MODIFIER_MIN } from '@/shared/lib/card-font'
import { languageDisplayName } from '@/shared/lib/language-name'

const FONT_STEPS = Array.from({ length: CARD_FONT_MODIFIER_MAX - CARD_FONT_MODIFIER_MIN + 1 }, (_, index) => {
  const modifier = CARD_FONT_MODIFIER_MIN + index
  return { modifier, offset: modifier - CARD_FONT_MODIFIER_DEFAULT }
})

import { CardsView } from '../ui/cards-view'
import { SettingsLoading } from '../ui/settings-loading'

import type { SettingsData } from './use-settings-data'

export function CardsScreen({ data }: { data: SettingsData }) {
  const { locale } = useIntl()
  const languages = useLiveRead(data.database, readSpeechLanguages, SPEECH_LANGUAGE_TABLES)
  const font = useCardFontControls(data.database, data.ownerId)
  const values = data.values
  if (values === null || languages.status !== 'ready' || !font.ready) return <SettingsLoading />
  return (
    <CardsView
      fontSteps={FONT_STEPS}
      fonts={languages.data.map((language) => ({ code: language.code, name: languageDisplayName(language.code, locale, language.name), modifier: font.modifierOf(language.code) }))}
      checkDuplicates={values['card.duplicates.check']}
      duplicatesInAllDecks={values['card.duplicates.all_decks']}
      onFont={font.setModifier}
      onCheckDuplicates={(on) => data.save('card.duplicates.check', on)}
      onDuplicatesInAllDecks={(on) => data.save('card.duplicates.all_decks', on)}
    />
  )
}
