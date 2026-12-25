import { CheckIcon } from 'lucide-react'
import { useId } from 'react'

import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { READER_PALETTE_THEMES, readerThemeProps, type ReaderPaletteTheme, type ReaderTheme } from '@/shared/lib/reader-theme'

const THEME_LABEL: Readonly<Record<ReaderPaletteTheme, MessageId>> = {
  paper: 'common.readerTheme.paper',
  sepia: 'common.readerTheme.sepia',
  sage: 'common.readerTheme.sage',
  night: 'common.readerTheme.night',
  amoled: 'common.readerTheme.amoled',
}

export interface ReaderThemePickerProps {
  theme: ReaderTheme
  onThemeChange: (theme: ReaderTheme) => void
}

export function ReaderThemePicker({ theme, onThemeChange }: ReaderThemePickerProps) {
  const t = useT()
  const followId = useId()

  return (
    <div data-slot="reader-theme-picker" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={followId}>{t('common.readerTheme.followApp')}</Label>
        <Switch id={followId} checked={theme === 'auto'} onCheckedChange={(checked) => onThemeChange(checked ? 'auto' : 'sepia')} />
      </div>
      <RadioGroup
        aria-label={t('common.readerTheme.label')}
        value={theme === 'auto' ? '' : theme}
        onValueChange={(next: unknown) => {
          if (typeof next === 'string' && next !== '') onThemeChange(next as ReaderPaletteTheme)
        }}
        className="grid-cols-5 gap-2"
      >
        {READER_PALETTE_THEMES.map((preset) => {
          const active = theme === preset
          const swatch = readerThemeProps(preset)
          return (
            <RadioGroupItem
              key={preset}
              {...swatch}
              value={preset}
              variant="swatch"
              aria-label={t(THEME_LABEL[preset])}
              title={t(THEME_LABEL[preset])}
              className={swatch.className}
            >
              {active ? <CheckIcon aria-hidden="true" className="size-4" /> : <span aria-hidden="true">Aa</span>}
            </RadioGroupItem>
          )
        })}
      </RadioGroup>
    </div>
  )
}
