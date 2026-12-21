import { BookOpenIcon, CopyIcon, KeyboardIcon, Link2Icon, ListIcon, RefreshCwIcon, ShuffleIcon, WifiOffIcon, type LucideIcon } from 'lucide-react'

import { Alert, AlertTitle } from '@/components/ui/alert'
import { NEW_LEARNING_STEPS, type NewLearningStep, type StudySettings } from '@/features/study'
import { useT } from '@/shared/hooks/use-t'

import { SelectSettingRow, SettingSection, SwitchSettingRow } from './setting-rows'

const STEP_ICON: Readonly<Record<NewLearningStep, LucideIcon>> = { review: BookOpenIcon, match: Link2Icon, guess: ListIcon, recall: RefreshCwIcon, fill: KeyboardIcon }

export interface LearningViewProps {
  settings: StudySettings
  synced: boolean
  windowSizes: readonly number[]
  onShuffle: (shuffle: boolean) => void
  onWindowSize: (size: number) => void
  onGame: (step: NewLearningStep, enabled: boolean) => void
}

export function LearningView({ settings, synced, windowSizes, onShuffle, onWindowSize, onGame }: LearningViewProps) {
  const t = useT()
  const enabled = new Set<NewLearningStep>(settings.enabledSteps)
  const lastOn = enabled.size === 1
  return (
    <>
      {synced ? null : (
        <Alert>
          <WifiOffIcon aria-hidden="true" />
          <AlertTitle>{t('settings.study.notSynced')}</AlertTitle>
        </Alert>
      )}
      <SettingSection label={t('settings.study.round')} part="sgl" groupPart="settings-group">
        <SwitchSettingRow part="settings-group/row" icon={ShuffleIcon} tone="vocab" title={t('settings.study.shuffle')} checked={settings.shuffleCards} disabled={!synced} onCheckedChange={onShuffle} />
        <SelectSettingRow
          part="settings-group/row-2"
          icon={CopyIcon}
          tone="vocab"
          title={t('settings.study.windowSize')}
          items={windowSizes.map((size) => ({ value: String(size), label: t('settings.study.cards', { count: size }) }))}
          value={String(settings.windowSize)}
          disabled={!synced}
          onValueChange={(value) => onWindowSize(Number(value))}
        />
      </SettingSection>
      <SettingSection label={t('settings.study.games')} part="sgl-2" groupPart="settings-group-2" footer={t('settings.study.gamesHint')}>
        {NEW_LEARNING_STEPS.map((step) => (
          <SwitchSettingRow key={step} icon={STEP_ICON[step]} title={t(`study.step.${step}`)} checked={enabled.has(step)} disabled={!synced || (lastOn && enabled.has(step))} onCheckedChange={(on) => onGame(step, on)} />
        ))}
      </SettingSection>
    </>
  )
}
