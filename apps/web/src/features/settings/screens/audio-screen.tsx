import { useIntl } from 'react-intl'

import { PRONUNCIATION_RULE_ORDER } from '@/features/audio'
import { PAUSE_CHOICES } from '@/features/autoplay'
import { readSpeechLanguages, SPEECH_LANGUAGE_TABLES } from '@/features/preferences'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useSpeechVoices } from '@/shared/hooks/use-speech-voices'
import { useT } from '@/shared/hooks/use-t'
import { languageDisplayName } from '@/shared/lib/language-name'
import { isSpeechSupported, speak, SPEECH_RATES } from '@/shared/lib/speech'

import { AudioView } from '../ui/audio-view'
import { SettingsLoading } from '../ui/settings-loading'

import type { SettingsData } from './use-settings-data'

const baseCode = (code: string) => code.toLowerCase().split(/[-_]/)[0] ?? code

export function AudioScreen({ data }: { data: SettingsData }) {
  const t = useT()
  const { locale } = useIntl()
  const languages = useLiveRead(data.database, readSpeechLanguages, SPEECH_LANGUAGE_TABLES)
  const deviceVoices = useSpeechVoices()
  const values = data.values
  if (values === null || languages.status !== 'ready') return <SettingsLoading />
  const chosenVoices = values['speech.voices']
  const skipRules = values['speech.skip_rules']
  const voices = languages.data.map((language) => {
    const base = baseCode(language.code)
    const options = deviceVoices.filter((voice) => baseCode(voice.lang) === base).map((voice) => ({ value: voice.voiceURI, label: voice.name }))
    const chosen = chosenVoices[base]
    return { code: language.code, name: languageDisplayName(language.code, locale, language.name), options, chosen: chosen !== undefined && options.some((option) => option.value === chosen) ? chosen : null }
  })
  return (
    <AudioView
      canSpeak={isSpeechSupported()}
      autoRead={values['speech.auto_read']}
      rate={values['speech.rate']}
      rates={SPEECH_RATES}
      voices={voices}
      rules={PRONUNCIATION_RULE_ORDER}
      skipRules={skipRules}
      pauseMs={values['game.autoplay.pause_ms']}
      pauseBetweenCardsMs={values['game.autoplay.pause_between_cards_ms']}
      pauseChoices={PAUSE_CHOICES}
      repeat={values['game.autoplay.repeat']}
      onAutoRead={(on) => data.save('speech.auto_read', on)}
      onRate={(rate) => data.save('speech.rate', rate)}
      onSample={() => void speak(t('settings.speech.sample'), locale)}
      onVoice={(code, voice) => {
        const base = baseCode(code)
        const next = Object.fromEntries(Object.entries(chosenVoices).filter(([key]) => key !== base))
        if (voice !== null) next[base] = voice
        data.save('speech.voices', next)
      }}
      onVoiceTest={(language) => void speak(languages.data.find((row) => row.code === language.code)?.name ?? language.name, language.code)}
      onSkipRule={(rule, on) => data.save('speech.skip_rules', PRONUNCIATION_RULE_ORDER.filter((entry) => (entry === rule ? on : skipRules.includes(entry))))}
      onPause={(ms) => data.save('game.autoplay.pause_ms', ms)}
      onPauseBetweenCards={(ms) => data.save('game.autoplay.pause_between_cards_ms', ms)}
      onRepeat={(on) => data.save('game.autoplay.repeat', on)}
    />
  )
}
