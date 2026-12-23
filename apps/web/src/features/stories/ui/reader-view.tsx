import { ChevronLeftIcon, ChevronRightIcon, MessageSquareIcon, XIcon } from 'lucide-react'
import { useId, useState, type MouseEvent } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { READER_SEPIA_CLASS, useReaderTheme } from '@/shared/hooks/use-reader-theme'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, SectionSurface, sectionSurfaceClassName } from '@/shared/ui'

import type { StoryBlock } from '../domain/story-blocks'
import type { PanelAnchor, ReaderTab } from '../hooks/use-reader-panel'
import { CommentSidePanel } from './comment-side-panel'
import { PanelToggles, ReaderBar } from './reader-bar'
import { ReaderBlocks } from './reader-chapter-blocks'
import type { ReaderPanelProps, ReaderViewProps } from './reader-view-types'

export type { ReaderChapterLink, ReaderPanelProps, ReaderViewProps } from './reader-view-types'

export const CHAPTER_END_ID = 'story-chapter-end'
export const CHAPTER_COMMENTS_ID = 'story-chapter-comments'

const READER_SURFACE_CLASS = 'p-5 transition-colors duration-200 md:p-6'

function estimateReadingMinutes(blocks: readonly StoryBlock[]): number {
  let words = 0
  for (const block of blocks) {
    if (block.kind === 'text' || block.kind === 'quote' || block.kind === 'heading') {
      const trimmed = block.text.trim()
      if (trimmed !== '') words += trimmed.split(/\s+/).length
    }
  }
  return words > 0 ? Math.max(1, Math.round(words / 180)) : 0
}

function ChapterEnd(props: ReaderViewProps) {
  const t = useT()
  return (
    <footer
      id={CHAPTER_END_ID}
      data-part="rlay/reader/endch"
      className={sectionSurfaceClassName({ radius: 'lg', className: cn('mt-10 flex flex-col gap-6 md:mt-12', READER_SURFACE_CLASS) })}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p data-part="rlay/reader/endch/meta" className="text-muted-foreground type-meta">
          {t('story.reader.chapterEnd', { number: props.number })}
        </p>
        <Button variant="quiet" size="sm" onClick={props.onOpenChapterComments}>
          <MessageSquareIcon data-icon="inline-start" aria-hidden="true" />
          {props.chapterCommentCount > 0 ? t('story.comments.chapterCount', { count: props.chapterCommentCount }) : t('story.comments.chapter')}
        </Button>
      </div>
      {props.next === null ? <p className="text-foreground type-body">{t(props.isCompleted ? 'story.reader.storyEnd' : 'story.reader.moreComing')}</p> : null}
      {props.previous !== null || props.next !== null ? (
        <ActionGroup className="w-full min-w-0 gap-3">
          {props.previous === null ? null : (
            <AppLink
              to="/stories/$storyId/chapters/$chapterId"
              params={{ storyId: props.storyId, chapterId: props.previous.id }}
              className={cn(buttonVariants({ variant: 'outline', size: 'default' }), 'grow md:grow-0')}
            >
              <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
              {t('story.reader.previous')}
            </AppLink>
          )}
          {props.next === null ? null : (
            <AppLink
              to="/stories/$storyId/chapters/$chapterId"
              data-part="rlay/reader/endch/btn"
              params={{ storyId: props.storyId, chapterId: props.next.id }}
              state={() => ({ chapterStartAt: Date.now() })}
              className={cn(buttonVariants({ size: 'default' }), 'grow md:ml-auto md:grow-0')}
            >
              {t('story.chapter.number', { number: props.next.number })}
              <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
            </AppLink>
          )}
        </ActionGroup>
      ) : null}
    </footer>
  )
}

function ReaderState(props: ReaderViewProps) {
  const t = useT()
  if (props.status === 'loading') {
    return (
      <SectionSurface radius="lg" role="status" aria-busy="true" aria-label={t('common.loading')} className={cn('appear-late flex flex-col gap-4', READER_SURFACE_CLASS)}>
        <span className="sr-only type-meta">{t('common.loading')}</span>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </SectionSurface>
    )
  }
  if (props.status === 'error') {
    return (
      <SectionSurface radius="lg" className={READER_SURFACE_CLASS}>
        <Alert variant="destructive">
          <AlertTitle>{t('story.error.title')}</AlertTitle>
          <AlertDescription>{t('story.error.body')}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={props.onRetry}>
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      </SectionSurface>
    )
  }
  const offline = props.status === 'offline'
  return (
    <SectionSurface radius="lg" className={READER_SURFACE_CLASS}>
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{t(offline ? 'story.reader.offlineTitle' : 'story.reader.notFoundTitle')}</EmptyTitle>
          <EmptyDescription>{t(!offline ? 'story.reader.notFoundBody' : props.inLibrary ? 'story.reader.offlineSyncing' : 'story.reader.offlineBody')}</EmptyDescription>
        </EmptyHeader>
        {offline && !props.inLibrary ? <Button onClick={props.onAddToLibrary}>{t('story.library.add')}</Button> : null}
      </Empty>
    </SectionSurface>
  )
}

function PanelTabs({ panel, closable }: { panel: ReaderPanelProps; closable: boolean }) {
  const t = useT()
  return (
    <Tabs value={panel.tab} onValueChange={(value: ReaderTab) => panel.onTabChange(value)} className="gap-6">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 overflow-x-auto scrollbar-none">
          <TabsList variant="line" aria-label={t('story.reader.panel')} className="w-max min-w-full gap-2 sm:gap-3">
            <TabsTrigger value="lookup">{t('story.reader.tab.lookup')}</TabsTrigger>
            <TabsTrigger value="words">{t('story.reader.tab.words')}</TabsTrigger>
            <TabsTrigger value="comments">{t('story.reader.tab.comments')}</TabsTrigger>
          </TabsList>
        </div>
        {closable ? (
          <Button variant="quiet" size="icon-sm" aria-label={t('common.close')} onClick={panel.onClose}>
            <XIcon aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <TabsContent value="lookup">{panel.lookup}</TabsContent>
      <TabsContent value="words">{panel.words}</TabsContent>
      <TabsContent value="comments" className="flex flex-col gap-3">
        <h2 className="type-item text-foreground">{panel.commentsTitle}</h2>
        {panel.comments}
      </TabsContent>
    </Tabs>
  )
}

function anchorIdOf(anchor: PanelAnchor, anchorOf: (blockId: string) => string): string | null {
  if (anchor.at === 'block') return anchorOf(anchor.blockId)
  return anchor.at === 'end' ? CHAPTER_END_ID : null
}

const INTERACTIVE_TARGET = 'a, button, input, textarea, select, label, [role="button"], [role="slider"], [data-slot="popover-content"]'

export function ReaderView(props: ReaderViewProps) {
  const t = useT()
  const intl = useIntl()
  const panelId = useId()
  const [paragraphCommentsMode, setParagraphCommentsMode] = useState(false)
  const [chromeHidden, setChromeHidden] = useState(false)
  const { panel } = props
  const lang = props.blocks.lang === '' ? undefined : props.blocks.lang
  const docked = panel.layout === 'docked'
  const mobileSheet = panel.layout === 'sheet'
  const paragraphPicking = mobileSheet && paragraphCommentsMode
  const showParagraphComments = paragraphCommentsMode || ((props.appearance?.inlineComments ?? true) && !mobileSheet)
  const ready = props.status === 'ready'
  const readingMinutes = ready ? estimateReadingMinutes(props.blocks.blocks) : 0
  const readerSurface = useReaderTheme(props.appearance?.surfaceSync)
  const explicitTheme = props.appearance?.theme !== undefined && props.appearance.theme !== 'auto' ? props.appearance.theme : undefined
  const nonSepiaExplicit = explicitTheme !== undefined && explicitTheme !== 'sepia'
  const useSepiaScheme = !nonSepiaExplicit && (explicitTheme === 'sepia' || readerSurface.isSepia)
  const readerTheme = nonSepiaExplicit ? explicitTheme : useSepiaScheme ? 'sepia' : undefined
  const percent = Math.round(100 * props.chapterProgress)
  const hideChrome = chromeHidden && ready && !panel.open && !paragraphPicking

  const handleReadingTap = (event: MouseEvent<HTMLElement>) => {
    if (!ready) return
    const target = event.target as HTMLElement | null
    if (target?.closest(INTERACTIVE_TARGET) !== null) return
    const selection = typeof window !== 'undefined' ? window.getSelection()?.toString() : ''
    if (selection !== undefined && selection.length > 0) return
    setChromeHidden((current) => !current)
  }

  return (
    <div data-slot="reader" data-reader-theme={readerTheme} className={cn('flex min-h-dvh flex-col bg-background text-foreground transition-colors duration-200', useSepiaScheme && READER_SEPIA_CLASS)}>
      <ReaderBar props={props} panelId={panelId} hidden={hideChrome} onTocOpenChange={(open) => open && setChromeHidden(false)} />
      <div data-part="rlay" className="mx-auto flex w-full max-w-360 flex-1 px-4 md:px-6">
        <div aria-hidden="true" className="hidden min-w-0 flex-1 basis-0 lg:block xl:min-w-28" />
        <main
          data-part="rlay/reader"
          onClick={handleReadingTap}
          className="mx-auto w-full max-w-170 min-w-0 pt-6 pb-20 md:pt-14 md:pb-20 lg:mx-0 lg:shrink lg:grow-0 lg:basis-170"
        >
          <header data-part="rlay/reader/head" className="flex flex-col items-center gap-2 pb-8 text-center md:pb-12">
            <p data-part="rlay/reader/meta" className="text-muted-foreground type-label">
              {intl.formatMessage({ id: 'story.reader.place' }, { story: <span key="s" lang={lang}>{props.storyTitle}</span>, number: props.number, total: props.total })}
              {readingMinutes > 0 ? (
                <>
                  {' · '}
                  <span className="tabular-nums">{t('story.reader.minutesEst', { minutes: readingMinutes })}</span>
                </>
              ) : null}
            </p>
            <h1 data-part="rlay/reader/h1" data-free-name="" lang={lang} className="break-keep text-balance type-title text-foreground">
              {props.chapterTitle}
            </h1>
          </header>
          {ready ? (
            <div className="reader-chapter-enter">
              <ReaderBlocks {...props.blocks} showParagraphComments={showParagraphComments} />
              <ChapterEnd {...props} />
              {props.chapterComments === undefined || props.chapterComments === null || props.chapterComments === false ? null : (
                <SectionSurface radius="lg" className={cn('mt-6 md:mt-8 *:first:mt-0 *:first:border-t-0 *:first:pt-0 md:*:first:mt-0 md:*:first:pt-0', READER_SURFACE_CLASS)}>
                  {props.chapterComments}
                </SectionSurface>
              )}
            </div>
          ) : (
            <ReaderState {...props} />
          )}
        </main>
        <div className={cn('hidden min-w-0 flex-1 basis-0 lg:flex', docked && panel.open && 'min-w-86')}>
          {docked && panel.open && ready ? (
            <CommentSidePanel id={panelId} label={t('story.reader.panel')} anchorId={anchorIdOf(panel.anchor, props.blocks.anchorOf)}>
              <PanelTabs panel={panel} closable />
            </CommentSidePanel>
          ) : null}
        </div>
      </div>
      {docked || !ready ? null : (
        <div
          className={cn(
            'sticky bottom-0 border-t border-border bg-background/95 pb-safe backdrop-blur-md transition-all duration-200 ease-out motion-reduce:transition-none',
            hideChrome && 'pointer-events-none translate-y-full opacity-0',
          )}
        >
          {paragraphPicking ? (
            <div className="mx-auto flex max-w-170 items-center justify-between gap-3 px-4 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <MessageSquareIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                <p role="status" className="min-w-0 text-pretty type-label text-foreground">
                  {glueLastWord(t('story.comments.pickParagraph'))}
                </p>
              </div>
              <Button variant="outline" size="default" className="shrink-0" onClick={() => setParagraphCommentsMode(false)}>
                {t('story.comments.done')}
              </Button>
            </div>
          ) : (
            <div className="mx-auto flex max-w-170 flex-col gap-2 px-4 py-2">
              {props.onScrub === undefined ? null : (
                <div className="flex min-h-8 items-center gap-3">
                  <Slider
                    aria-label={t('story.reader.scrub')}
                    min={0}
                    max={100}
                    step={1}
                    value={percent}
                    onValueChange={(value) => {
                      const next = Array.isArray(value) ? (value[0] ?? percent) : value
                      props.onScrub?.(next / 100)
                    }}
                  />
                  <span aria-hidden="true" className="w-10 shrink-0 text-right tabular-nums text-muted-foreground type-meta">
                    {percent}%
                  </span>
                </div>
              )}
              <div className="flex justify-center">
                <PanelToggles
                  panel={panel}
                  panelId={panelId}
                  className="gap-2"
                  onPickParagraphComments={mobileSheet ? () => setParagraphCommentsMode(true) : undefined}
                />
              </div>
            </div>
          )}
        </div>
      )}
      <Sheet open={panel.open && !docked && ready} onOpenChange={(open) => !open && panel.onClose()} onOpenChangeComplete={(open) => !open && panel.onSheetClosed()}>
        <SheetContent id={panelId} side="bottom" closeLabel={t('common.close')}>
          <SheetHeader>
            <SheetTitle>{intl.formatMessage({ id: 'story.chapter.titled' }, { number: props.number, title: <span key="t" lang={lang}>{props.chapterTitle}</span> })}</SheetTitle>
          </SheetHeader>
          <SheetBody className="min-h-0 flex-1">
            <PanelTabs panel={panel} closable={false} />
          </SheetBody>
        </SheetContent>
      </Sheet>
      <p role="status" className="sr-only type-meta">
        {panel.announcement}
      </p>
    </div>
  )
}
