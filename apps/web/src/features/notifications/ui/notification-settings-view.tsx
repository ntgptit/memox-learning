import { useId } from 'react'

import { Switch } from '@/components/ui/switch'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { SectionSurface, SettingsRow, SettingsRowEnd, SettingsRowText } from '@/shared/ui'

import { CategoryTile } from './category-tile'

export interface NotificationSettingsViewProps {
  categories: readonly { category: string; enabled: boolean }[]
  onToggle: (category: string, enabled: boolean) => void
}

function CategoryRow({ category, enabled, onToggle }: { category: string; enabled: boolean; onToggle: (enabled: boolean) => void }) {
  const t = useT()
  const titleId = useId()
  return (
    <SettingsRow data-size="row">
      <CategoryTile category={category} />
      <SettingsRowText titleId={titleId} title={t(`notification.category.${category}` as MessageId)} description={glueLastWord(t(`notification.settings.${category}` as MessageId))} />
      <SettingsRowEnd>
        <Switch aria-labelledby={titleId} checked={enabled} onCheckedChange={(next) => onToggle(next)} />
      </SettingsRowEnd>
    </SettingsRow>
  )
}

export function NotificationSettingsView({ categories, onToggle }: NotificationSettingsViewProps) {
  const t = useT()
  const labelId = useId()
  return (
    <SectionSurface as="section" aria-labelledby={labelId} density="flush" className="overflow-hidden">
      <div className="flex flex-col gap-1 border-b border-border px-4 py-3.5 md:px-5 md:py-4">
        <h2 id={labelId} data-part="sgl" className="type-heading text-foreground">
          {t('notification.settings.groups')}
        </h2>
        <p className="type-meta text-pretty text-muted-foreground">{t('notification.settings.description')}</p>
      </div>
      <ul data-slot="settings-group" data-part="settings-group" className="flex flex-col divide-y divide-border">
        {categories.map((item) => (
          <CategoryRow key={item.category} category={item.category} enabled={item.enabled} onToggle={(enabled) => onToggle(item.category, enabled)} />
        ))}
      </ul>
      <p className="border-t border-border px-4 py-3 type-meta text-pretty text-muted-foreground md:px-5">
        {t('notification.settings.mandatory')} {t('notification.settings.reminders')}
      </p>
    </SectionSurface>
  )
}
