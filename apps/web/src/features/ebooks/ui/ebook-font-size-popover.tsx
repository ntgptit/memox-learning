import { ALargeSmallIcon, DownloadIcon, MinusIcon, PlusIcon, RotateCcwIcon } from 'lucide-react'
import { useId } from 'react'

import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'

import type { EbookFontScaleControls } from '../hooks/use-ebook-font-scale'

export type EbookReaderSurfaceOption = 'light' | 'dark' | 'sepia'

export interface EbookSelectOption {
  value: string
  label: string
}

export interface EbookFontSizePopoverProps {
  font?: EbookFontScaleControls
  surface: EbookReaderSurfaceOption
  onSurfaceChange: (surface: EbookReaderSurfaceOption) => void
  onOpenChange?: (open: boolean) => void
  chapterId: string
  chapterItems: readonly EbookSelectOption[]
  onSelectChapter: (chapterId: string) => void
  activePageId: string | null
  pageItems: readonly EbookSelectOption[]
  onSelectPage: (pageId: string | null) => void
  languageItems: readonly EbookSelectOption[]
  selectedLanguageId: number | null
  onSelectLanguage: (languageId: number) => void
  mode: 'crafted' | 'reading'
  templateOutdated: boolean
  onModeChange: (mode: 'crafted' | 'reading') => void
  showTranslation: boolean
  onToggleTranslation: () => void
  hasStudyGuide?: boolean
  showStudyGuide?: boolean
  onToggleStudyGuide?: () => void
  canDownloadOffline: boolean
  downloadBusy: boolean
  onDownloadOffline: () => void
}

export function EbookFontSizePopover({
  font,
  surface,
  onSurfaceChange,
  onOpenChange,
  chapterId,
  chapterItems,
  onSelectChapter,
  activePageId,
  pageItems,
  onSelectPage,
  languageItems,
  selectedLanguageId,
  onSelectLanguage,
  mode,
  templateOutdated,
  onModeChange,
  showTranslation,
  onToggleTranslation,
  hasStudyGuide = false,
  showStudyGuide = true,
  onToggleStudyGuide,
  canDownloadOffline,
  downloadBusy,
  onDownloadOffline,
}: EbookFontSizePopoverProps) {
  const t = useT()
  const translationId = useId()
  const studyGuideId = useId()

  return (
    <Popover onOpenChange={onOpenChange}>
      <PopoverTrigger render={<Button variant="quiet" size="icon" aria-label={t('ebooks.reader.settings')} className="shrink-0" />}>
        <ALargeSmallIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-below-reader-bar w-80 overflow-y-auto p-4">
        <PopoverTitle className="sr-only">{t('ebooks.reader.settings')}</PopoverTitle>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="type-label text-foreground">{t('ebooks.reader.surfaceLabel')}</span>
            <ToggleGroup
              aria-label={t('ebooks.reader.surfaceLabel')}
              value={[surface]}
              onValueChange={(value: string[]) => {
                const next = value[0]
                if (next === 'light' || next === 'dark' || next === 'sepia') onSurfaceChange(next)
              }}
              className="grid w-full grid-cols-3 gap-2"
            >
              <ToggleGroupItem value="light" className="w-full">
                {t('ebooks.reader.surface.light')}
              </ToggleGroupItem>
              <ToggleGroupItem value="dark" className="w-full">
                {t('ebooks.reader.surface.dark')}
              </ToggleGroupItem>
              <ToggleGroupItem value="sepia" className="w-full">
                {t('ebooks.reader.surface.sepia')}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {font === undefined ? null : (
            <>
              <Separator />
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-label text-foreground">{t('ebooks.reader.textSize')}</span>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon-sm" aria-label={t('ebooks.reader.smaller')} disabled={!font.canSmaller} onClick={font.onSmaller}>
                      <MinusIcon aria-hidden="true" />
                    </Button>
                    <span className="min-w-11 text-center type-label tabular-nums text-foreground">{font.scalePercent}%</span>
                    <Button variant="outline" size="icon-sm" aria-label={t('ebooks.reader.larger')} disabled={!font.canLarger} onClick={font.onLarger}>
                      <PlusIcon aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                {font.isDefault ? null : (
                  <Button variant="quiet" size="sm" onClick={font.onReset} className="w-full justify-center">
                    <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                    {t('ebooks.reader.resetTextSize')}
                  </Button>
                )}
              </div>
            </>
          )}

          <Separator />
          <div className="flex flex-col gap-2.5">
            <Select
              items={[...chapterItems]}
              value={chapterId}
              onValueChange={(next: string | null) => {
                if (next !== null && next !== chapterId) onSelectChapter(next)
              }}
            >
              <SelectTrigger size="sm" aria-label={t('ebooks.reader.chapterLabel')} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {chapterItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              items={[...pageItems]}
              value={activePageId ?? '__all__'}
              onValueChange={(next: string | null) => {
                if (next === null || next === '__all__') onSelectPage(null)
                else onSelectPage(next)
              }}
            >
              <SelectTrigger size="sm" aria-label={t('ebooks.pageLabel')} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {pageItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <Separator />
          <div className="flex flex-col gap-2">
            <span className="type-label text-foreground">{t('ebooks.reader.modeLabel')}</span>
            <ToggleGroup
              aria-label={t('ebooks.reader.modeLabel')}
              value={[mode]}
              onValueChange={(value: string[]) => {
                const next = value[0]
                if (next === 'crafted' && !templateOutdated) onModeChange('crafted')
                else if (next === 'reading') onModeChange('reading')
              }}
              className="grid w-full grid-cols-2 gap-2"
            >
              <ToggleGroupItem value="crafted" disabled={templateOutdated} className="w-full">
                {t('ebooks.mode.crafted')}
              </ToggleGroupItem>
              <ToggleGroupItem value="reading" className="w-full">
                {t('ebooks.mode.reading')}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-2.5">
            {languageItems.length > 1 && selectedLanguageId !== null ? (
              <div className="flex flex-col gap-2">
                <span className="type-label text-foreground">{t('ebooks.detail.languageLabel')}</span>
                <Select
                  items={[...languageItems]}
                  value={String(selectedLanguageId)}
                  onValueChange={(next: string | null) => {
                    if (next !== null) onSelectLanguage(Number(next))
                  }}
                >
                  <SelectTrigger size="sm" aria-label={t('ebooks.detail.languageLabel')} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {languageItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={translationId} className="type-label text-foreground">
                {t('ebooks.reader.languageLabel')}
              </label>
              <Switch id={translationId} checked={showTranslation} onCheckedChange={() => onToggleTranslation()} />
            </div>
            {hasStudyGuide && onToggleStudyGuide ? (
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={studyGuideId} className="type-label text-foreground">
                  {t('ebooks.reader.studyGuideLabel')}
                </label>
                <Switch id={studyGuideId} checked={showStudyGuide} onCheckedChange={() => onToggleStudyGuide()} />
              </div>
            ) : null}
          </div>

          {canDownloadOffline ? (
            <>
              <Separator />
              <Button type="button" size="sm" variant="outline" disabled={downloadBusy} onClick={onDownloadOffline} className="w-full">
                {downloadBusy ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" aria-hidden="true" />}
                {t('ebooks.reader.downloadOffline')}
              </Button>
            </>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  )
}
