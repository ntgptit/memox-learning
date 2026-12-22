import type { LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { SectionSurface, SettingsRow, SettingsRowEnd, SettingsRowIcon, SettingsRowItem, SettingsRowText, type SettingsTileTone } from '@/shared/ui'

export function SettingSection({ label, part, groupPart, bare = false, footer, children }: { label: string; part: string; groupPart?: string; bare?: boolean; footer?: string; children: ReactNode }) {
  const id = useId()
  return (
    <SectionSurface as="section" aria-labelledby={id} density="flush" className="overflow-hidden">
      <div className="border-b border-border px-4 py-4 md:px-5">
        <h2 id={id} data-part={part} className="type-heading text-foreground">
          {label}
        </h2>
      </div>
      {bare ? (
        <div className="flex flex-col gap-4 p-4 md:p-5">{children}</div>
      ) : (
        <ul data-slot="settings-group" data-part={groupPart} className="flex flex-col divide-y divide-border">
          {children}
        </ul>
      )}
      {footer === undefined ? null : <p className="border-t border-border px-4 py-3 type-meta text-pretty text-muted-foreground md:px-5">{footer}</p>}
    </SectionSurface>
  )
}

interface RowBase {
  icon: LucideIcon
  tone?: SettingsTileTone
  title: string
  description?: string
  part?: string
}

export function SwitchSettingRow({ icon, tone, title, description, part, checked, disabled = false, onCheckedChange }: RowBase & { checked: boolean; disabled?: boolean; onCheckedChange: (checked: boolean) => void }) {
  const titleId = useId()
  return (
    <SettingsRow data-size="row" data-part={part}>
      <SettingsRowIcon icon={icon} tone={tone} />
      <SettingsRowText title={title} description={description === undefined ? undefined : glueLastWord(description)} titleId={titleId} />
      <SettingsRowEnd>
        <Switch aria-labelledby={titleId} checked={checked} disabled={disabled} onCheckedChange={(next) => onCheckedChange(next)} />
      </SettingsRowEnd>
    </SettingsRow>
  )
}

export interface SettingChoice<T extends string> {
  value: T
  label: string
}

export function SelectSettingRow<T extends string>({
  icon,
  tone,
  title,
  description,
  part,
  items,
  value,
  disabled = false,
  onValueChange,
  extra,
}: RowBase & { items: readonly SettingChoice<T>[]; value: T; disabled?: boolean; onValueChange: (value: T) => void; extra?: ReactNode }) {
  const titleId = useId()
  return (
    <SettingsRow data-size="row" data-part={part} className="flex-wrap md:flex-nowrap">
      <SettingsRowIcon icon={icon} tone={tone} className="order-1" />
      <SettingsRowText title={title} description={description === undefined ? undefined : glueLastWord(description)} titleId={titleId} className="order-2" />
      {extra === undefined ? null : <span className="order-3 shrink-0 md:order-4">{extra}</span>}
      <SettingsRowEnd className="order-4 w-full gap-2 pl-0 md:order-3 md:w-auto">
        <Select items={items} value={value} disabled={disabled} onValueChange={(next) => next !== null && onValueChange(next as T)}>
          <SelectTrigger aria-labelledby={titleId} className="w-full min-w-0 flex-1 md:w-56 large-type:md:w-64 md:flex-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </SettingsRowEnd>
    </SettingsRow>
  )
}

export function ActionSettingRow({ icon, tone, title, description, part, disabled = false, danger = false, onClick }: RowBase & { disabled?: boolean; danger?: boolean; onClick: () => void }) {
  return (
    <SettingsRowItem>
      <Button variant="row" size="row" data-part={part} disabled={disabled} onClick={onClick}>
        <SettingsRowIcon icon={icon} tone={tone} />
        <SettingsRowText title={title} description={description} danger={danger} />
        {danger ? null : <SettingsRowEnd />}
      </Button>
    </SettingsRowItem>
  )
}
