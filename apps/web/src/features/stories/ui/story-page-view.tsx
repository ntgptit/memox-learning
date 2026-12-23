import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, HeartIcon, LanguagesIcon, PlusIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { sharedObjectProps, storyCoverTransitionName } from '@/shared/lib/view-transition'
import { ActionGroup, AppLink, ObjectCompact, SectionSurface, StagePageShell, StoryBook } from '@/shared/ui'

import type { StoryPageModel } from '../screens/story-page-model'

import { StoryChapterList } from './story-chapter-list'
import { STAGE_PILL } from './story-stage'
import { StoryWordsPanel, type StoryWordsPanelProps } from './story-words-panel'

export interface StoryPageViewProps {
  status: 'loading' | 'error' | 'notFound' | 'ready'
  model: StoryPageModel | null
  offline: boolean
  libraryBusy: boolean
  onToggleLibrary: () => void
  onResetChapter: (chapterId: string) => void
  onRetry: () => void
  words: Omit<StoryWordsPanelProps, 'titleLang'>
  comments?: ReactNode
}

function ReadAction({ model }: { model: StoryPageModel }) {
  const t = useT()
  const { resume } = model
  if (resume.kind === 'empty') return null
  if (resume.kind === 'finished') {
    return <p className="text-muted-foreground type-body">{t(resume.waitingForMore ? 'story.detail.waiting' : 'story.detail.finished')}</p>
  }
  return (
    <AppLink
      data-part="band/shero/cl-2/btn"
      to="/stories/$storyId/chapters/$chapterId"
      params={{ storyId: model.id, chapterId: resume.chapterId }}
      className={buttonVariants({ size: 'lg', className: 'grow sm:grow-0' })}
    >
      {resume.kind === 'continue' ? t('story.detail.continue', { number: resume.number }) : t('story.detail.read')}
      <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
    </AppLink>
  )
}

function StoryBand({ model, libraryBusy, onToggleLibrary }: { model: StoryPageModel; libraryBusy: boolean; onToggleLibrary: () => void }) {
  const t = useT()
  const lang = model.titleLang === '' ? undefined : model.titleLang
  const morph = sharedObjectProps(storyCoverTransitionName(model.id), ['/stories'])
  const book = <StoryBook title={model.title} titleLang={model.titleLang} level={model.level} image={model.image} illustration={{ key: model.illustrationKey, seed: model.id }} size="l" />
  return (
    <section aria-labelledby="story-title" className="flex flex-col px-4 pt-4 pb-5 md:px-10 md:pt-7 md:pb-10">
      <AppLink data-part="band/more" to="/stories" className="inline-flex min-h-11 items-center gap-1 self-start text-muted-foreground type-label hover:text-foreground max-md:hidden">
        <ChevronLeftIcon aria-hidden="true" className="size-4" />
        {t('story.catalogue.title')}
      </AppLink>
      <div data-part="band/shero" className="flex flex-col gap-4 md:flex-row md:items-center md:gap-10 md:pt-3 lg:gap-12">
        <div data-part="band/shero/bkw" className="self-start max-md:hidden" {...morph}>
          {book}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start gap-4">
            <ObjectCompact fit="upright" className="md:hidden">
              <div {...morph}>{book}</div>
            </ObjectCompact>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <ul data-part="band/shero/cl" aria-label={t('story.detail.facts')} className="flex flex-wrap gap-2">
                {model.level === '' ? null : (
                  <li data-part="band/shero/cl/chip">
                    <span className={STAGE_PILL}>{model.level}</span>
                  </li>
                )}
                {model.genres.map((genre) => (
                  <li key={genre}>
                    <span className={STAGE_PILL}>{genre}</span>
                  </li>
                ))}
                {model.parallel ? (
                  <li>
                    <span className={cn(STAGE_PILL, 'gap-2')}>
                      <LanguagesIcon aria-hidden="true" className="size-4" />
                      {t('story.facts.parallel')}
                    </span>
                  </li>
                ) : null}
                {model.glossary ? (
                  <li>
                    <span className={STAGE_PILL}>{t('story.facts.glossary')}</span>
                  </li>
                ) : null}
              </ul>
              <h1 data-part="band/shero/h1" id="story-title" data-free-name="" lang={lang} className="break-keep type-display text-foreground">
                {model.title}
              </h1>
              <p data-part="band/shero/lead" className="text-muted-foreground type-lead">
                {t(model.isCompleted ? 'story.detail.complete' : 'story.detail.ongoing', { count: model.chapterCount })}
              </p>
            </div>
          </div>
          {model.description === '' ? null : <p data-part="band/shero/body" className="mt-3 max-w-150 text-muted-foreground type-body md:mt-4">{model.description}</p>}
          {model.readCount > 0 ? (
            <div className="mt-3 flex items-center gap-3 md:mt-4">
              <Progress
                value={model.progressPercent}
                size="sm"
                tone="story"
                aria-label={t('story.detail.progressCount', { done: model.readCount, total: model.chapterCount })}
                className="min-w-0 max-w-72 flex-1 gap-0"
              />
              <span aria-hidden="true" className="shrink-0 text-muted-foreground type-meta tabular-nums">
                {t('story.detail.progressCount', { done: model.readCount, total: model.chapterCount })}
              </span>
            </div>
          ) : null}
          <div data-part="band/shero/cl-2" className="mt-4 flex flex-col gap-3 md:mt-6 md:flex-row md:items-center">
            <ActionGroup className="w-full min-w-0 gap-3 md:w-auto">
              <ReadAction model={model} />
              <Button
                data-part="band/shero/cl-2/btn-2"
                variant={model.inLibrary ? 'secondary' : 'outline'}
                size="lg"
                className="grow sm:grow-0"
                aria-pressed={model.inLibrary}
                disabled={libraryBusy}
                onClick={onToggleLibrary}
              >
                {libraryBusy ? <Spinner data-icon="inline-start" /> : model.inLibrary ? <CheckIcon data-icon="inline-start" aria-hidden="true" /> : <PlusIcon data-icon="inline-start" aria-hidden="true" />}
                {t(model.inLibrary ? 'story.badge.inLibrary' : 'story.library.add')}
              </Button>
            </ActionGroup>
            {model.likeCount > 0 ? (
              <p data-part="band/shero/cl-2/cl" className="inline-flex items-center gap-2 text-muted-foreground type-label">
                <HeartIcon aria-hidden="true" className="size-4" />
                <span aria-hidden="true">{model.likeCount}</span>
                <span className="sr-only type-label">{t('story.like.count', { count: model.likeCount })}</span>
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

export function StoryPageView({ status, model, offline, libraryBusy, onToggleLibrary, onResetChapter, onRetry, words, comments }: StoryPageViewProps) {
  const t = useT()
  if (status === 'loading' || (status === 'ready' && model === null)) {
    return (
      <StagePageShell
        surface="stage"
        tone="story"
        launchState="loading"
        ariaBusy
        band={
          <div aria-hidden="true" className="flex flex-col gap-5 px-4 pt-5 pb-6 md:flex-row md:items-center md:gap-10 md:px-10 md:pt-8 md:pb-10 lg:gap-12">
            <Skeleton className="hidden h-84 w-60 shrink-0 md:block" />
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-9 w-2/3 md:h-12" />
              <Skeleton className="h-4 w-full max-w-120" />
              <Skeleton className="h-12 w-48" />
            </div>
          </div>
        }
        bodyClassName="gap-6 pt-6 md:pt-8"
      >
        <SectionSurface role="status" aria-busy="true" aria-label={t('common.loading')} className="flex flex-col gap-3 rounded-4xl p-6">
          <p className="sr-only type-meta">{t('common.loading')}</p>
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </SectionSurface>
      </StagePageShell>
    )
  }
  if (status === 'error') {
    return (
      <StagePageShell
        surface="stage"
        tone="story"
        launchState="error"
        band={
          <div className="flex flex-col gap-2 px-4 py-5 md:px-10 md:py-8">
            <AppLink to="/stories" className="inline-flex min-h-11 items-center gap-1 self-start text-muted-foreground type-label hover:text-foreground">
              <ChevronLeftIcon aria-hidden="true" className="size-4" />
              {t('story.catalogue.title')}
            </AppLink>
            <h1 className="type-display text-foreground">{t('story.catalogue.title')}</h1>
          </div>
        }
        bodyClassName="pt-6 md:pt-8"
      >
        <SectionSurface className="rounded-4xl p-6">
          <Alert variant="destructive">
            <AlertTitle>{t('story.error.title')}</AlertTitle>
            <AlertDescription>{t('story.error.body')}</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={onRetry}>
                {t('common.retry')}
              </Button>
            </AlertAction>
          </Alert>
        </SectionSurface>
      </StagePageShell>
    )
  }
  if (status === 'notFound' || model === null) {
    return (
      <StagePageShell
        surface="stage"
        tone="story"
        launchState="ready"
        band={
          <div className="flex flex-col gap-2 px-4 py-5 md:px-10 md:py-8">
            <AppLink to="/stories" className="inline-flex min-h-11 items-center gap-1 self-start text-muted-foreground type-label hover:text-foreground">
              <ChevronLeftIcon aria-hidden="true" className="size-4" />
              {t('story.catalogue.title')}
            </AppLink>
            <p className="type-lead text-muted-foreground">{t('story.catalogue.stageLead')}</p>
          </div>
        }
        bodyClassName="pt-6 md:pt-8"
      >
        <SectionSurface className="rounded-4xl p-6">
          <Empty>
            <EmptyHeader>
              <EmptyTitle>
                <h1 className="type-heading">{t('story.detail.notFoundTitle')}</h1>
              </EmptyTitle>
              <EmptyDescription>{t('story.detail.notFoundBody')}</EmptyDescription>
            </EmptyHeader>
            <AppLink to="/stories" className={buttonVariants({ variant: 'outline' })}>
              {t('story.library.browse')}
            </AppLink>
          </Empty>
        </SectionSurface>
      </StagePageShell>
    )
  }
  return (
    <StagePageShell
      surface="stage"
      tone="story"
      launchState="ready"
      band={<StoryBand model={model} libraryBusy={libraryBusy} onToggleLibrary={onToggleLibrary} />}
      bodyClassName="gap-6 pt-6 md:gap-8 md:pt-8"
    >
      {offline && !model.inLibrary ? (
        <Alert>
          <AlertTitle>{t('story.detail.offlineTitle')}</AlertTitle>
          <AlertDescription>{t('story.detail.offlineBody')}</AlertDescription>
        </Alert>
      ) : null}
      <SectionSurface className="rounded-4xl p-4 md:p-6">
        <Tabs defaultValue="chapters" className="gap-4 md:gap-6">
          <TabsList variant="line" data-part="utabs" aria-label={t('story.detail.chapters')}>
            <TabsTrigger data-part="utabs/a" value="chapters">{t('story.detail.tabChapters')}</TabsTrigger>
            {model.glossary ? <TabsTrigger data-part="utabs/a-2" value="words">{words.status === 'ready' ? t('story.detail.tabWordsCount', { count: words.words.length }) : t('story.detail.tabWords')}</TabsTrigger> : null}
          </TabsList>
          <TabsContent value="chapters">
            {model.chapters.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{t('story.detail.noChapters')}</EmptyTitle>
                  <EmptyDescription>{t('story.detail.noChaptersBody')}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <StoryChapterList storyId={model.id} titleLang={model.titleLang} chapters={model.chapters} onReset={onResetChapter} />
            )}
          </TabsContent>
          {model.glossary ? (
            <TabsContent value="words">
              <StoryWordsPanel {...words} titleLang={model.titleLang} />
            </TabsContent>
          ) : null}
        </Tabs>
      </SectionSurface>
      {comments === undefined || comments === null || comments === false ? null : (
        <SectionSurface className="rounded-4xl p-4 md:p-6 *:first:mt-0 *:first:border-t-0 *:first:pt-0 md:*:first:mt-0 md:*:first:pt-0">
          {comments}
        </SectionSurface>
      )}
    </StagePageShell>
  )
}
