import { CopyIcon, LayersIcon, TypeIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'

import { SelectSettingRow, SettingSection, SwitchSettingRow } from './setting-rows'

export interface CardsViewProps {
  fontSteps: readonly { modifier: number; offset: number }[]
  fonts: readonly { code: string; name: string; modifier: number }[]
  checkDuplicates: boolean
  duplicatesInAllDecks: boolean
  onFont: (code: string, modifier: number) => void
  onCheckDuplicates: (on: boolean) => void
  onDuplicatesInAllDecks: (on: boolean) => void
}

export function CardsView(props: CardsViewProps) {
  const t = useT()
  const { locale } = useIntl()
  const signed = new Intl.NumberFormat(locale, { signDisplay: 'exceptZero' })
  return (
    <>
      {props.fonts.length === 0 ? null : (
        <SettingSection label={t('study.font.title')} part="sgl" groupPart="settings-group" footer={t('study.font.description')}>
          {props.fonts.map((font) => (
            <SelectSettingRow
              key={font.code}
              icon={TypeIcon}
              title={t('study.font.language', { language: font.name })}
              items={props.fontSteps.map((step) => ({ value: String(step.modifier), label: step.offset === 0 ? t('study.font.default') : signed.format(step.offset) }))}
              value={String(font.modifier)}
              onValueChange={(value) => props.onFont(font.code, Number(value))}
            />
          ))}
        </SettingSection>
      )}
      <SettingSection label={t('settings.cards.title')} part="sgl-2" groupPart="settings-group-2">
        <SwitchSettingRow icon={CopyIcon} title={t('settings.cards.duplicates')} description={t('settings.cards.duplicatesHint')} checked={props.checkDuplicates} onCheckedChange={props.onCheckDuplicates} />
        <SwitchSettingRow
          icon={LayersIcon}
          title={t('settings.cards.duplicatesAll')}
          description={t('settings.cards.duplicatesAllHint')}
          checked={props.duplicatesInAllDecks}
          disabled={!props.checkDuplicates}
          onCheckedChange={props.onDuplicatesInAllDecks}
        />
      </SettingSection>
    </>
  )
}
