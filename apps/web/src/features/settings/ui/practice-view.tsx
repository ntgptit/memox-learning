import { CaseSensitiveIcon, RocketIcon, SeparatorVerticalIcon, TimerIcon } from 'lucide-react'

import { useId } from 'react'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { FillSeparator } from '@/features/preferences'
import type { SingleGameSelection } from '@/features/srs'
import { useT } from '@/shared/hooks/use-t'
import { SettingsRowIcon, SettingsRowText } from '@/shared/ui'

import { SelectSettingRow, SettingSection, SwitchSettingRow } from './setting-rows'

export interface PracticeViewProps {
  singleGame: SingleGameSelection
  singleGameChoices: readonly SingleGameSelection[]
  recallSeconds: number
  recallChoices: readonly number[]
  separators: readonly FillSeparator[]
  separatorChoices: readonly FillSeparator[]
  languages: readonly { code: string; name: string; caseSensitive: boolean }[]
  onSingleGame: (selection: SingleGameSelection) => void
  onRecallSeconds: (seconds: number) => void
  onSeparators: (separators: FillSeparator[]) => void
  onCaseSensitive: (code: string, on: boolean) => void
}

export function PracticeView(props: PracticeViewProps) {
  const t = useT()
  const separatorsId = useId()
  return (
    <>
      <SettingSection label={t('deck.detail.singleGame')} part="sgl" groupPart="settings-group" footer={t('settings.srs.singleGameHint')}>
        <SelectSettingRow
          part="settings-group/row"
          icon={RocketIcon}
          tone="vocab"
          title={t('settings.games.short.single')}
          items={props.singleGameChoices.map((selection) => ({ value: selection, label: t(`settings.srs.singleGame.${selection}`) }))}
          value={props.singleGame}
          onValueChange={props.onSingleGame}
        />
      </SettingSection>
      <SettingSection label={t('study.step.recall')} part="sgl-2" groupPart="settings-group-2">
        <SelectSettingRow
          part="settings-group-2/row"
          icon={TimerIcon}
          tone="vocab"
          title={t('settings.games.short.recallTimer')}
          description={t('settings.games.recallTimerHint')}
          items={props.recallChoices.map((seconds) => ({ value: String(seconds), label: t('settings.autoplay.seconds', { seconds }) }))}
          value={String(props.recallSeconds)}
          onValueChange={(value) => props.onRecallSeconds(Number(value))}
        />
      </SettingSection>
      <SettingSection label={t('study.step.fill')} part="sgl-3" groupPart="settings-group-3" footer={props.languages.length === 0 ? t('settings.games.fillCaseEmpty') : t('settings.games.fillCaseHint')}>
        <li data-part="settings-group-3/row" className="flex flex-col gap-3 px-4 py-3.5 md:px-5">
          <span className="flex items-center gap-3 md:gap-3.5">
            <SettingsRowIcon icon={SeparatorVerticalIcon} tone="vocab" />
            <SettingsRowText titleId={separatorsId} title={t('settings.games.short.fillSeparators')} description={t('settings.games.fillSeparatorsHint')} />
          </span>
          <ToggleGroup
            multiple
            aria-labelledby={separatorsId}
            value={[...props.separators]}
            onValueChange={(next: string[]) => props.onSeparators(props.separatorChoices.filter((choice) => next.includes(choice)))}
            className="max-w-full flex-wrap md:pl-14.5"
          >
            {props.separatorChoices.map((separator) => (
              <ToggleGroupItem key={separator} value={separator}>
                {t(separator === ',' ? 'settings.games.separator.comma' : 'settings.games.separator.semicolon')}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </li>
        {props.languages.map((language) => (
          <SwitchSettingRow
            key={language.code}
            icon={CaseSensitiveIcon}
            title={language.name}
            description={t('settings.games.short.fillCase')}
            checked={language.caseSensitive}
            onCheckedChange={(on) => props.onCaseSensitive(language.code, on)}
          />
        ))}
      </SettingSection>
    </>
  )
}
