import { CheckIcon } from 'lucide-react'
import { useId } from 'react'

import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { READER_PALETTE_THEMES, readerThemeProps, type ReaderPaletteTheme, type ReaderTheme } from '@/shared/lib/reader-theme'
import { cn } from '@/shared/lib/utils'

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
        <label htmlFor={followId} className="type-label text-foreground">
          {t('common.readerTheme.followApp')}
        </label>
        <Switch id={followId} checked={theme === 'auto'} onCheckedChange={(checked) => onThemeChange(checked ? 'auto' : 'sepia')} />
      </div>
      <div role="radiogroup" aria-label={t('common.readerTheme.label')} className="grid grid-cols-5 gap-2">
        {READER_PALETTE_THEMES.map((preset) => {
          const active = theme === preset
          const swatch = readerThemeProps(preset)
          return (
            <Button
              key={preset}
              {...swatch}
              variant="outline"
              size="sm"
              role="radio"
              aria-checked={active}
              aria-label={t(THEME_LABEL[preset])}
              title={t(THEME_LABEL[preset])}
              onClick={() => onThemeChange(preset)}
              className={cn(
                'h-11 rounded-xl border-border bg-background px-0 text-foreground hover:bg-card',
                active && 'ring-2 ring-primary ring-offset-2 ring-offset-popover',
                swatch.className,
              )}
            >
              {active ? <CheckIcon aria-hidden="true" className="size-4" /> : <span aria-hidden="true">Aa</span>}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
