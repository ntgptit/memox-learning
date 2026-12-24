import { ALargeSmallIcon, MinusIcon, PlusIcon } from 'lucide-react'
import { useId } from 'react'

import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { READER_FONT_FAMILIES, READER_LINE_HEIGHTS, type ReaderFontFamily, type ReaderLineHeight } from '@/features/preferences'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ReaderThemePicker } from '@/shared/ui'

import type { ReaderAppearanceControls } from '../hooks/use-reader-preferences'
import type { ReaderViewProps } from './reader-view-types'

const FONT_LABEL: Readonly<Record<ReaderFontFamily, MessageId>> = {
  sans: 'story.reader.font.sans',
  serif: 'story.reader.font.serif',
}

const LINE_HEIGHT_LABEL: Readonly<Record<ReaderLineHeight, MessageId>> = {
  compact: 'story.reader.lineHeight.compact',
  normal: 'story.reader.lineHeight.normal',
  relaxed: 'story.reader.lineHeight.relaxed',
}

export function ReaderSettingsPopover({
  font,
  appearance,
  hasTranslations,
}: {
  font: ReaderViewProps['font']
  appearance?: ReaderAppearanceControls
  hasTranslations: boolean
}) {
  const t = useT()
  const inlineCommentsId = useId()
  const inlineTranslationsId = useId()
  if (font === null && appearance === undefined) return null

  return (
    <Popover>
      <PopoverTrigger render={<Button data-part="rbar/icb-2" variant="quiet" size="icon" aria-label={t('story.reader.textSize')} />}>
        <ALargeSmallIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-below-reader-bar w-80 overflow-y-auto p-4">
        <PopoverTitle className="sr-only">{t('story.reader.appearance')}</PopoverTitle>
        <div className="flex flex-col gap-4">
          {appearance === undefined ? null : (
            <ReaderThemePicker theme={appearance.theme} onThemeChange={appearance.onThemeChange} />
          )}

          {font === null ? null : (
            <>
              {appearance === undefined ? null : <Separator />}
              <div className="flex items-center justify-between gap-2">
                <span className="type-label text-foreground">{t('story.reader.textSize')}</span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon-sm" aria-label={t('story.reader.smaller')} disabled={!font.canSmaller} onClick={font.onSmaller}>
                    <MinusIcon aria-hidden="true" />
                  </Button>
                  <Button variant="outline" size="icon-sm" aria-label={t('story.reader.larger')} disabled={!font.canLarger} onClick={font.onLarger}>
                    <PlusIcon aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </>
          )}

          {appearance === undefined ? null : (
            <>
              <Separator />
              <div className="flex flex-col gap-2">
                <span className="type-label text-foreground">{t('story.reader.fontFamily')}</span>
                <ToggleGroup
                  aria-label={t('story.reader.fontFamily')}
                  value={[appearance.fontFamily]}
                  onValueChange={(value: string[]) => {
                    const next = value[0] as ReaderFontFamily | undefined
                    if (next !== undefined) appearance.onFontFamilyChange(next)
                  }}
                  className="grid w-full grid-cols-2 gap-2"
                >
                  {READER_FONT_FAMILIES.map((family) => (
                    <ToggleGroupItem key={family} value={family} className={cn('w-full', family === 'serif' && 'reader-font-serif')}>
                      {t(FONT_LABEL[family])}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>

              <div className="flex flex-col gap-2">
                <span className="type-label text-foreground">{t('story.reader.lineHeight')}</span>
                <ToggleGroup
                  aria-label={t('story.reader.lineHeight')}
                  value={[appearance.lineHeight]}
                  onValueChange={(value: string[]) => {
                    const next = value[0] as ReaderLineHeight | undefined
                    if (next !== undefined) appearance.onLineHeightChange(next)
                  }}
                  className="grid w-full grid-cols-3 gap-2"
                >
                  {READER_LINE_HEIGHTS.map((spacing) => (
                    <ToggleGroupItem key={spacing} value={spacing} className="w-full">
                      {t(LINE_HEIGHT_LABEL[spacing])}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>

              <Separator />
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={inlineCommentsId} className="type-label text-foreground">
                  {t('story.reader.inlineComments')}
                </label>
                <Switch id={inlineCommentsId} checked={appearance.inlineComments} onCheckedChange={appearance.onInlineCommentsChange} />
              </div>
              {hasTranslations ? (
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={inlineTranslationsId} className="type-label text-foreground">
                    {t('story.reader.inlineTranslations')}
                  </label>
                  <Switch id={inlineTranslationsId} checked={appearance.inlineTranslations} onCheckedChange={appearance.onInlineTranslationsChange} />
                </div>
              ) : null}
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
