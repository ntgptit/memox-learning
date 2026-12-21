import { BracesIcon, ClockIcon, GaugeIcon, LanguagesIcon, PlayIcon, RepeatIcon, TimerIcon, Volume2Icon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'

import { SelectSettingRow, SettingSection, SwitchSettingRow } from './setting-rows'

type Rule = 'round' | 'curly' | 'box' | 'angle'
const DEVICE_DEFAULT = 'device'

export interface AudioViewProps {
  canSpeak: boolean
  autoRead: boolean
  rate: number
  rates: readonly number[]
  voices: readonly { code: string; name: string; options: readonly { value: string; label: string }[]; chosen: string | null }[]
  rules: readonly Rule[]
  skipRules: readonly Rule[]
  pauseMs: number
  pauseBetweenCardsMs: number
  pauseChoices: readonly number[]
  repeat: boolean
  onAutoRead: (on: boolean) => void
  onRate: (rate: number) => void
  onSample: () => void
  onVoice: (code: string, voice: string | null) => void
  onVoiceTest: (language: { code: string; name: string }) => void
  onSkipRule: (rule: Rule, on: boolean) => void
  onPause: (ms: number) => void
  onPauseBetweenCards: (ms: number) => void
  onRepeat: (on: boolean) => void
}

export function AudioView(props: AudioViewProps) {
  const t = useT()
  const pauseItems = props.pauseChoices.map((ms) => ({ value: String(ms), label: t('settings.autoplay.seconds', { seconds: ms / 1000 }) }))
  return (
    <>
      <SettingSection label={t('settings.speech.title')} part="sgl" groupPart="settings-group">
        <SwitchSettingRow part="settings-group/row" icon={Volume2Icon} title={t('settings.speech.autoRead')} description={t('settings.speech.autoReadHint')} checked={props.autoRead} onCheckedChange={props.onAutoRead} />
        <SelectSettingRow
          part="settings-group/row-2"
          icon={GaugeIcon}
          title={t('settings.speech.rate')}
          description={t('settings.speech.rateHint')}
          items={props.rates.map((rate) => ({ value: String(rate), label: t('settings.speech.rateValue', { rate }) }))}
          value={String(props.rate)}
          onValueChange={(value) => props.onRate(Number(value))}
          extra={
            props.canSpeak ? (
              <Button variant="quiet" size="icon" aria-label={t('settings.speech.test')} onClick={props.onSample}>
                <PlayIcon aria-hidden="true" />
              </Button>
            ) : undefined
          }
        />
      </SettingSection>
      {props.canSpeak && props.voices.length > 0 ? (
        <SettingSection label={t('settings.speech.voices')} part="sgl-2" groupPart="settings-group-2" footer={t('settings.speech.voicesHint')}>
          {props.voices.map((language) => (
            <SelectSettingRow
              key={language.code}
              icon={LanguagesIcon}
              title={language.name}
              {...(language.options.length === 0 ? { description: t('settings.speech.voicesNone') } : {})}
              items={[{ value: DEVICE_DEFAULT, label: t('settings.speech.voiceDefault') }, ...language.options]}
              value={language.chosen ?? DEVICE_DEFAULT}
              disabled={language.options.length === 0}
              onValueChange={(value) => props.onVoice(language.code, value === DEVICE_DEFAULT ? null : value)}
              extra={
                language.options.length === 0 ? undefined : (
                  <Button variant="quiet" size="icon" aria-label={t('settings.speech.voiceTest', { language: language.name })} onClick={() => props.onVoiceTest(language)}>
                    <PlayIcon aria-hidden="true" />
                  </Button>
                )
              }
            />
          ))}
        </SettingSection>
      ) : null}
      <SettingSection label={t('settings.speech.skip')} part="sgl-3" groupPart="settings-group-3" footer={t('settings.speech.skipHint')}>
        {props.rules.map((rule) => (
          <SwitchSettingRow key={rule} icon={BracesIcon} title={t(`settings.speech.skip.${rule}`)} checked={props.skipRules.includes(rule)} onCheckedChange={(on) => props.onSkipRule(rule, on)} />
        ))}
      </SettingSection>
      <SettingSection label={t('settings.autoplay.title')} part="sgl-4" groupPart="settings-group-4">
        <SelectSettingRow icon={ClockIcon} title={t('settings.autoplay.pause')} description={t('settings.autoplay.pauseHint')} items={pauseItems} value={String(props.pauseMs)} onValueChange={(value) => props.onPause(Number(value))} />
        <SelectSettingRow
          icon={TimerIcon}
          title={t('settings.autoplay.pauseBetweenCards')}
          description={t('settings.autoplay.pauseBetweenCardsHint')}
          items={pauseItems}
          value={String(props.pauseBetweenCardsMs)}
          onValueChange={(value) => props.onPauseBetweenCards(Number(value))}
        />
        <SwitchSettingRow icon={RepeatIcon} title={t('settings.autoplay.repeat')} description={t('settings.autoplay.repeatHint')} checked={props.repeat} onCheckedChange={props.onRepeat} />
      </SettingSection>
    </>
  )
}
