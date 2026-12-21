import { BellIcon, BellOffIcon, ClockIcon, PlusIcon, XIcon } from 'lucide-react'

import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ReminderWindowSetting } from '@/features/srs'
import { useT } from '@/shared/hooks/use-t'
import { SettingsRow, SettingsRowEnd, SettingsRowIcon, SettingsRowItem } from '@/shared/ui'

import { SettingSection, SwitchSettingRow } from './setting-rows'

function TimeSelect({ label, value, options, unavailable, onChange }: { label: string; value: string; options: readonly string[]; unavailable: string; onChange: (time: string) => void }) {
  const items = options.map((time) => ({ value: time, label: time }))
  return (
    <Select items={items} value={value} onValueChange={(next) => next !== null && onChange(next)}>
      <SelectTrigger aria-label={label} className="w-28 max-w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value} disabled={item.value === unavailable}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

export interface RemindersViewProps {
  enabled: boolean
  denied: boolean
  windows: readonly ReminderWindowSetting[]
  maxWindows: number
  timeOptions: (current: string) => readonly string[]
  onToggle: (enabled: boolean) => void
  onChange: (index: number, edge: 'start' | 'end', time: string) => void
  onRemove: (index: number) => void
  onAdd: () => void
  onOpenSettings: () => void
}

export function RemindersView(props: RemindersViewProps) {
  const t = useT()
  const { windows } = props
  return (
    <>
      {props.denied ? (
        <Alert variant="destructive">
          <BellOffIcon aria-hidden="true" />
          <AlertTitle>{t('settings.reminders.denied')}</AlertTitle>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={props.onOpenSettings}>
              {t('settings.reminders.openSettings')}
            </Button>
          </AlertAction>
        </Alert>
      ) : null}
      <SettingSection label={t('settings.tab.reminders')} part="sgl" groupPart="settings-group">
        <SwitchSettingRow part="settings-group/row" icon={BellIcon} title={t('settings.reminders.enabled')} checked={props.enabled && !props.denied} disabled={props.denied} onCheckedChange={props.onToggle} />
      </SettingSection>
      <SettingSection label={t('settings.reminders.windows')} part="sgl-2" groupPart="settings-group-2" footer={t('settings.reminders.note')}>
        {windows.map((window, index) => (
          <SettingsRow key={`${index}-${window.start}-${window.end}`} className="flex-wrap">
            <SettingsRowIcon icon={ClockIcon} />
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <TimeSelect label={t('settings.reminders.from', { index: index + 1 })} value={window.start} options={props.timeOptions(window.start)} unavailable={window.end} onChange={(time) => props.onChange(index, 'start', time)} />
              <span aria-hidden="true" className="type-body text-muted-foreground">
                –
              </span>
              <TimeSelect label={t('settings.reminders.to', { index: index + 1 })} value={window.end} options={props.timeOptions(window.end)} unavailable={window.start} onChange={(time) => props.onChange(index, 'end', time)} />
            </span>
            <SettingsRowEnd>
              <Button variant="quiet" size="icon" aria-label={t('settings.reminders.remove', { from: window.start, to: window.end })} disabled={windows.length <= 1} onClick={() => props.onRemove(index)}>
                <XIcon aria-hidden="true" />
              </Button>
            </SettingsRowEnd>
          </SettingsRow>
        ))}
        <SettingsRowItem>
          <Button variant="row" size="row" disabled={windows.length >= props.maxWindows} onClick={props.onAdd}>
            <SettingsRowIcon icon={PlusIcon} tone="vocab" />
            <span className="type-item text-link">{t('settings.reminders.add')}</span>
          </Button>
        </SettingsRowItem>
      </SettingSection>
    </>
  )
}
