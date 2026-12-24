import {
  EbookChapterRenderer,
  type EbookRuntimeHost,
  type EbookVolumeDefinition,
  type EbookVocabRef,
} from '@memox/ebook-templates/renderer'
import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { ChevronLeftIcon, DownloadIcon, LanguagesIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Toggle } from '@/components/ui/toggle'
import { useReaderTheme, type ReaderSurfaceSync } from '@/shared/hooks/use-reader-theme'
import { useT } from '@/shared/hooks/use-t'
import { languageDisplayName } from '@/shared/lib/language-name'
import { cn } from '@/shared/lib/utils'
import { AppLink, StickyBar } from '@/shared/ui'

import type { PersonalVocabDeck } from '../data/ebook-vocab-cards'
import type { EbookChapterBundle } from '../domain/ebook-models'
import type { EbookFontScaleControls } from '../hooks/use-ebook-font-scale'

import { EbookFontSizePopover, type EbookReaderSurfaceOption } from './ebook-font-size-popover'
import { EbookReaderNotices } from './ebook-reader-notices'
import { EbookReaderStateView } from './ebook-reader-states'
import { EbookVocabDialog } from './ebook-vocab-dialog'

export interface EbookReaderViewProps {
  status: 'loading' | 'ready' | 'notFound' | 'offline' | 'syncing' | 'error' | 'needsAppUpdate' | 'invalidDocument'
  ebookId: string
  bundle: EbookChapterBundle | null
  document: EbookChapterDocument | null
  host: EbookRuntimeHost | null
  loadedVolume: EbookVolumeDefinition | null
  templateOutdated?: boolean
  unsupportedBlockCount?: number
  brokenBlockCount?: number
  availableMediaAssetIds: ReadonlySet<string>
  availableTrackKeys: ReadonlySet<string>
  mode: 'crafted' | 'reading'
  showTranslation: boolean
  hasStudyGuide?: boolean
  showStudyGuide?: boolean
  selectedLanguageId: number | null
  activePageId: string | null
  initialTargetPageId?: string | null
  offlineStatus: 'offline' | 'online'
  downloadBusy: boolean
  downloadedOnDevice?: boolean
  font?: EbookFontScaleControls
  surfaceSync?: ReaderSurfaceSync
  activeVocab: EbookVocabRef | null
  personalDecks: readonly PersonalVocabDeck[]
  vocabSaving: boolean
  onSelectChapter: (chapterId: string) => void
  onSelectPage: (pageId: string | null) => void
  onSelectLanguage: (languageId: number) => void
  onModeChange: (mode: 'crafted' | 'reading') => void
  onToggleTranslation: () => void
  onToggleStudyGuide?: () => void
  onDownloadOffline: () => void
  onCloseVocab: () => void
  onSaveVocab: (deckId: string | null) => void
  onRetry: () => void
}

function appDarkActive(): boolean {
  return typeof window !== 'undefined' && window.document.documentElement.classList.contains('dark')
}

export function EbookReaderView({
  status,
  ebookId,
  bundle,
  document,
  host,
  loadedVolume,
  templateOutdated = false,
  unsupportedBlockCount = 0,
  brokenBlockCount = 0,
  availableMediaAssetIds,
  availableTrackKeys,
  mode,
  showTranslation,
  hasStudyGuide = false,
  showStudyGuide = true,
  selectedLanguageId,
  activePageId,
  initialTargetPageId = null,
  offlineStatus,
  downloadBusy,
  downloadedOnDevice = false,
  font,
  surfaceSync,
  activeVocab,
  personalDecks,
  vocabSaving,
  onSelectChapter,
  onSelectPage,
  onSelectLanguage,
  onModeChange,
  onToggleTranslation,
  onToggleStudyGuide,
  onDownloadOffline,
  onCloseVocab,
  onSaveVocab,
  onRetry,
}: EbookReaderViewProps) {
  const t = useT()
  const { locale } = useIntl()
  const readerTheme = useReaderTheme(surfaceSync)
  const [toneOverride, setToneOverride] = useState<'auto' | 'light' | 'dark'>('auto')
  const [barHidden, setBarHidden] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const lastScrollYRef = useRef(0)

  useEffect(() => {
    if (typeof window === 'undefined') return
    lastScrollYRef.current = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      const delta = y - lastScrollYRef.current
      lastScrollYRef.current = y
      if (y <= 64) {
        setBarHidden(false)
        return
      }
      if (delta > 10 && y > 96) {
        setBarHidden(true)
      } else if (delta < -8) {
        setBarHidden(false)
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (
    status === 'loading' ||
    status === 'error' ||
    status === 'offline' ||
    status === 'needsAppUpdate' ||
    status === 'invalidDocument'
  ) {
    return <EbookReaderStateView status={status} ebookId={ebookId} onRetry={onRetry} />
  }

  if (status === 'notFound' || bundle === null) {
    return <EbookReaderStateView status="notFound" ebookId={ebookId} onRetry={onRetry} />
  }

  if (status === 'syncing' || document === null || host === null) {
    return <EbookReaderStateView status="syncing" ebookId={ebookId} onRetry={onRetry} />
  }

  const chapterItems = bundle.chapters.map((item) => ({
    value: item.id,
    label: `${t('ebooks.detail.chapterNumber', { number: item.chapterNumber })} · ${item.title}`,
  }))

  const pageItems = [
    { value: '__all__', label: t('ebooks.allPages', { count: document.pages.length }) },
    ...document.pages.map((page) => ({
      value: page.pageId,
      label: page.pageLabel || t('ebooks.pageFallback', { order: page.pageOrder }),
    })),
  ]

  const languageItems = bundle.translationLanguages.map((lang) => ({
    value: String(lang.languageId),
    label: languageDisplayName(lang.code, locale, lang.name),
  }))

  const activePageLabel = pageItems.find((item) => item.value === (activePageId ?? '__all__'))?.label ?? ''
  const canDownloadOffline = offlineStatus === 'online' && !downloadedOnDevice
  const currentSurface: EbookReaderSurfaceOption = readerTheme.isSepia
    ? 'sepia'
    : toneOverride === 'auto'
      ? appDarkActive()
        ? 'dark'
        : 'light'
      : toneOverride
  const surfaceClass = readerTheme.isSepia
    ? readerTheme.schemeClass
    : toneOverride === 'light'
      ? 'scheme-paper'
      : toneOverride === 'dark'
        ? 'dark'
        : undefined

  const handleSurfaceChange = (next: EbookReaderSurfaceOption) => {
    if (next === 'sepia') {
      setToneOverride('auto')
      readerTheme.setSurface('sepia')
      return
    }
    setToneOverride(next)
    readerTheme.setSurface('default')
  }

  const hideMobileBar = barHidden && !settingsOpen

  return (
    <div data-slot="ebook-reader" className={cn('flex min-h-dvh flex-col bg-background text-foreground transition-colors duration-200', surfaceClass)}>
      <StickyBar
        data-part="rbar"
        data-mobile-hidden={hideMobileBar ? 'true' : undefined}
        className={cn(
          'border-border/80 bg-background/92 backdrop-blur-md transition-all duration-200 ease-out motion-reduce:transition-none',
          hideMobileBar && 'max-md:pointer-events-none max-md:-translate-y-full max-md:opacity-0',
        )}
      >
        <div className="mx-auto flex min-h-12 w-full max-w-4xl items-center gap-1.5 px-2 py-1 md:min-h-14 md:gap-2 md:px-4">
          <AppLink
            to="/ebooks/$ebookId"
            params={{ ebookId }}
            aria-label={t('ebooks.reader.backToBook')}
            className={buttonVariants({ variant: 'quiet', size: 'icon' })}
          >
            <ChevronLeftIcon aria-hidden="true" />
          </AppLink>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 data-free-name="" lang={bundle.chapter.titleLang} className="truncate type-item text-foreground">
              {bundle.chapter.title}
            </h1>
            <p className="truncate type-meta text-muted-foreground">
              {bundle.ebook.title}
              {activePageLabel !== '' ? ` · ${activePageLabel}` : ''}
            </p>
          </div>
          <Badge variant={offlineStatus === 'offline' ? 'secondary' : 'outline'} className="hidden shrink-0 sm:inline-flex">
            {t(offlineStatus === 'offline' ? 'ebooks.reader.offlineReady' : 'ebooks.reader.onlineMode')}
          </Badge>
          <Toggle
            pressed={showTranslation}
            onPressedChange={() => onToggleTranslation()}
            aria-label={t(showTranslation ? 'ebooks.translation.on' : 'ebooks.translation.off')}
          >
            <LanguagesIcon aria-hidden="true" />
            <span className="max-md:hidden">{t('ebooks.reader.languageLabel')}</span>
          </Toggle>
          {canDownloadOffline ? (
            <Button
              type="button"
              variant="quiet"
              size="icon"
              disabled={downloadBusy}
              aria-label={t('ebooks.reader.downloadOffline')}
              onClick={onDownloadOffline}
            >
              {downloadBusy ? <Spinner /> : <DownloadIcon aria-hidden="true" />}
            </Button>
          ) : null}
          <EbookFontSizePopover
            font={font}
            surface={currentSurface}
            onSurfaceChange={handleSurfaceChange}
            onOpenChange={(open) => {
              setSettingsOpen(open)
              if (open) setBarHidden(false)
            }}
            chapterId={bundle.chapter.id}
            chapterItems={chapterItems}
            onSelectChapter={onSelectChapter}
            activePageId={activePageId}
            pageItems={pageItems}
            onSelectPage={onSelectPage}
            languageItems={languageItems}
            selectedLanguageId={selectedLanguageId}
            onSelectLanguage={onSelectLanguage}
            mode={mode}
            templateOutdated={templateOutdated}
            onModeChange={onModeChange}
            showTranslation={showTranslation}
            onToggleTranslation={onToggleTranslation}
            hasStudyGuide={hasStudyGuide}
            showStudyGuide={showStudyGuide}
            onToggleStudyGuide={onToggleStudyGuide}
            canDownloadOffline={canDownloadOffline}
            downloadBusy={downloadBusy}
            onDownloadOffline={onDownloadOffline}
          />
        </div>
      </StickyBar>

      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3 px-0 pt-0 pb-safe sm:gap-6 sm:px-6 sm:py-6 md:py-8">
        <EbookReaderNotices
          templateOutdated={templateOutdated}
          unsupportedBlockCount={unsupportedBlockCount}
          brokenBlockCount={brokenBlockCount}
        />

        <EbookChapterRenderer
          document={document}
          host={host}
          volume={loadedVolume}
          mode={mode}
          activePageId={activePageId}
          initialTargetPageId={initialTargetPageId}
          fontScale={font?.scale}
          showStudyGuide={showStudyGuide}
          availableMediaAssetIds={availableMediaAssetIds}
          availableTrackKeys={availableTrackKeys}
        />
      </div>

      <EbookVocabDialog
        vocab={activeVocab}
        bookTitle={bundle.ebook.title}
        decks={personalDecks}
        saving={vocabSaving}
        onClose={onCloseVocab}
        onSave={onSaveVocab}
      />
    </div>
  )
}
