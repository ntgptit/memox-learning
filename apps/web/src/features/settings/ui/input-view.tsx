import { KeyboardIcon, LanguagesIcon } from 'lucide-react'

import { useT } from '@/shared/hooks/use-t'
import type { KeyboardMode } from '@/shared/lib/keyboard-mode'
import { SettingsRow, SettingsRowIcon, SettingsRowText } from '@/shared/ui'

import { SelectSettingRow, SettingSection } from './setting-rows'

export function InputView({ modes, mode, onMode }: { modes: readonly KeyboardMode[]; mode: KeyboardMode; onMode: (mode: KeyboardMode) => void }) {
  const t = useT()
  return (
    <>
      <SettingSection label={t('settings.input.keyboard')} part="sgl" groupPart="settings-group">
        <SelectSettingRow
          part="settings-group/row"
          icon={KeyboardIcon}
          title={t('settings.input.mode')}
          description={t(`settings.input.mode.${mode}.hint`)}
          items={modes.map((option) => ({ value: option, label: t(`settings.input.mode.${option}`) }))}
          value={mode}
          onValueChange={onMode}
        />
      </SettingSection>
      <SettingSection label={t('settings.input.languages')} part="sgl-2" groupPart="settings-group-2" footer={t('settings.input.languagesHint')}>
        <SettingsRow data-size="row" data-part="settings-group-2/row" className="**:break-keep">
          <SettingsRowIcon icon={LanguagesIcon} />
          <SettingsRowText title={t('settings.input.korean')} />
        </SettingsRow>
      </SettingSection>
    </>
  )
}
