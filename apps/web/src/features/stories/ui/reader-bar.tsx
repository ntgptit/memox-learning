import { BookOpenTextIcon, ChevronLeftIcon, HeartIcon, LanguagesIcon, MessageSquareIcon, MessageSquareTextIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'
import { Toggle } from '@/components/ui/toggle'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, StickyBar } from '@/shared/ui'

import { ReaderSettingsPopover } from './reader-settings-popover'
import { ReaderTocButton } from './reader-toc-sheet'
import type { ReaderPanelProps, ReaderViewProps } from './reader-view-types'

export function PanelToggles({
  panel,
  panelId,
  className,
  onPickParagraphComments,
}: {
  panel: ReaderPanelProps
  panelId: string
  className?: string
  onPickParagraphComments?: () => void
}) {
  const t = useT()
  const expanded = (tab: 'words' | 'comments') => panel.open && panel.tab === tab
  return (
    <div role="group" aria-label={t('story.reader.panel')} className={cn('flex items-center gap-1', className)}>
      <Button variant="ghost" size="sm" aria-expanded={expanded('words')} aria-controls={panel.open ? panelId : undefined} onClick={() => panel.onToggle('words')}>
        <BookOpenTextIcon data-icon="inline-start" aria-hidden="true" />
        {t('story.reader.openWords')}
      </Button>
      {onPickParagraphComments === undefined ? (
        <Button variant="ghost" size="sm" aria-expanded={expanded('comments')} aria-controls={panel.open ? panelId : undefined} onClick={() => panel.onToggle('comments')}>
          <MessageSquareTextIcon data-icon="inline-start" aria-hidden="true" />
          {t('story.reader.openComments')}
        </Button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
            <MessageSquareTextIcon data-icon="inline-start" aria-hidden="true" />
            {t('story.reader.openComments')}
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" sideOffset={8} className="w-auto min-w-52">
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => panel.onToggle('comments')}>
                <MessageSquareTextIcon aria-hidden="true" />
                {t('story.comments.chapter')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onPickParagraphComments}>
                <MessageSquareIcon aria-hidden="true" />
                {t('story.comments.paragraphMode')}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

export function ReaderBar({
  props,
  panelId,
  hidden = false,
  onTocOpenChange,
}: {
  props: ReaderViewProps
  panelId: string
  hidden?: boolean
  onTocOpenChange?: (open: boolean) => void
}) {
  const t = useT()
  const intl = useIntl()
  const percent = Math.round(100 * props.chapterProgress)
  return (
    <StickyBar
      data-part="rbar"
      className={cn(
        'border-border/80 bg-background/92 backdrop-blur-md transition-all duration-200 ease-out motion-reduce:transition-none',
        hidden && 'pointer-events-none -translate-y-full opacity-0',
      )}
    >
      <Progress value={percent} data-part="rbar/fprog" size="xs" tone="story" aria-label={t('story.reader.progress', { percent, number: props.number })} className="absolute inset-x-0 top-0 gap-0" />
      <div className="mx-auto flex min-h-13 w-full max-w-360 items-center gap-1 px-2 py-1 md:min-h-15 md:gap-2 md:px-4 md:py-0">
        <AppLink data-part="rbar/icb" to="/stories/$storyId" params={{ storyId: props.storyId }} aria-label={t('story.reader.backToStory')} className={buttonVariants({ variant: 'quiet', size: 'icon' })}>
          <ChevronLeftIcon aria-hidden="true" />
        </AppLink>
        <p data-part="rbar/ft2" className="line-clamp-2 min-w-0 flex-1 type-item md:truncate">
          {intl.formatMessage({ id: 'story.chapter.titled' }, { number: props.number, title: <span key="t" lang={props.blocks.lang || undefined}>{props.chapterTitle}</span> })}
        </p>
        {props.hasTranslations ? (
          <Toggle data-part="rbar/btn" pressed={props.translationsShown} onPressedChange={(pressed) => props.onTranslationsChange(pressed)} aria-label={t('story.reader.translation')}>
            <LanguagesIcon aria-hidden="true" />
            <span className="max-md:hidden">{t('story.reader.translation')}</span>
          </Toggle>
        ) : null}
        <ReaderSettingsPopover font={props.font} appearance={props.appearance} hasTranslations={props.hasTranslations} />
        <Button data-part="rbar/icb-3" variant="quiet" size="icon" aria-label={t('story.like.like')} aria-pressed={props.liked === true} disabled={props.liked === null || props.likeBusy} onClick={props.onLike}>
          <HeartIcon aria-hidden="true" className={cn(props.liked === true && 'fill-current text-pillar-story-foreground')} />
        </Button>
        {props.toc === undefined ? null : (
          <ReaderTocButton
            storyId={props.storyId}
            storyTitle={props.storyTitle}
            titleLang={props.blocks.lang}
            inLibrary={props.inLibrary}
            onToggleLibrary={props.toc.onToggleLibrary}
            toc={props.toc}
            onOpenChange={onTocOpenChange}
          />
        )}
        {props.panel.layout === 'docked' && props.status === 'ready' ? <PanelToggles panel={props.panel} panelId={panelId} className="ml-2 border-l border-border pl-2" /> : null}
      </div>
    </StickyBar>
  )
}
