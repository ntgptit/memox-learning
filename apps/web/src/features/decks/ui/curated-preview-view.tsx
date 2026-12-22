import { BookOpenIcon, ChevronLeftIcon, CopyIcon, Volume2Icon } from 'lucide-react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { leadingSyllable } from '@/shared/lib/leading-syllable'
import { deckCoverTransitionName, sharedObjectProps } from '@/shared/lib/view-transition'
import { AppLink, ConfirmDialog, DeckCover, SectionSurface, StagePageShell, sectionSurfaceClassName } from '@/shared/ui'

import type { CuratedPreviewModel } from '../screens/curated-model'

import { DECK_PAGE_SHELL, DeckMist } from './deck-blocks'

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)

export type CuratedCopy = { status: 'idle' } | { status: 'copying' } | { status: 'done'; deckId: string } | { status: 'failed' }

export interface CuratedPreviewViewProps {
  status: 'loading' | 'error' | 'not-found' | 'ready'
  offline: boolean
  onRetry: () => void
  model: CuratedPreviewModel | null
  copy: CuratedCopy
  onAdd: () => void
  confirmOpen: boolean
  onConfirmOpenChange: (open: boolean) => void
  onConfirmAdd: () => void
  onSpeak?: (word: string) => void
}

function BackLink() {
  const t = useT()
  return (
    <AppLink to="/curated" data-part="more" className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground max-md:hidden">
      <ChevronLeftIcon aria-hidden="true" data-part="more/i" className="size-4" />
      {t('curated.title')}
    </AppLink>
  )
}

function CardRows({ model, onSpeak }: { model: CuratedPreviewModel; onSpeak?: (word: string) => void }) {
  const t = useT()
  return (
    <section aria-labelledby="curated-cards" data-part="sec" className="flex flex-col gap-4">
      <div data-part="sec/sh">
        <h2 id="curated-cards" data-part="sec/sh/h2" className="type-heading text-foreground">
          {t('curated.previewTitle', { shown: model.cards.length, total: model.cardCount })}
        </h2>
      </div>
      <ul
        data-slot="section-surface"
        data-surface="raised"
        data-part="sec/rows"
        className={sectionSurfaceClassName({
          density: 'flush',
          className: 'divide-y divide-border overflow-hidden rounded-4xl',
        })}
      >
        {model.cards.map((card, index) => {
          const part = `sec/rows/${nth('row', index)}`
          return (
            <li key={`${card.word}-${index}`} data-part={part} className="min-w-0">
              <div className="flex min-h-16 min-w-0 items-center gap-4 px-4 py-3 motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:bg-secondary/60 md:px-6">
                <span aria-hidden="true" lang={model.wordLang} data-part={`${part}/rlead/syl`} className="grid size-11 shrink-0 place-items-center rounded-xl bg-pillar-vocab type-item break-keep text-pillar-vocab-foreground">
                  {leadingSyllable(card.word)}
                </span>
                <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span lang={model.wordLang} data-part={`${part}/rb/tt`} data-free-name="" className="break-keep type-item text-foreground">
                    {glueLastWord(card.word)}
                  </span>
                  <span lang={model.meaningLang} data-part={`${part}/rb/st`} className="type-meta text-muted-foreground">
                    {card.meaning}
                  </span>
                </span>
                {onSpeak === undefined ? null : (
                  <Button variant="quiet" size="icon-sm" aria-label={t('card.list.speak', { text: card.word })} onClick={() => onSpeak(card.word)}>
                    <Volume2Icon aria-hidden="true" />
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function CopyStatus({ copy, model }: { copy: CuratedCopy; model: CuratedPreviewModel }) {
  const t = useT()
  if (copy.status === 'done') {
    return (
      <Alert>
        <AlertDescription>{t('curated.cloned')}</AlertDescription>
        <AlertAction>
          <AppLink to="/decks/$deckId" params={{ deckId: copy.deckId }} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            {t('curated.openCopy')}
          </AppLink>
        </AlertAction>
      </Alert>
    )
  }
  if (copy.status === 'failed') {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t('curated.cloneFailed')}</AlertDescription>
      </Alert>
    )
  }
  const hint = model.copies === 0 ? t('curated.copyHint') : t(model.olderCopy ? 'curated.haveOlder' : 'curated.haveIt', { count: model.copies })
  return (
    <p data-part="dhead/txt/meta" className="type-meta text-muted-foreground">
      {hint}
    </p>
  )
}

function Ready(props: CuratedPreviewViewProps & { model: CuratedPreviewModel }) {
  const t = useT()
  const { model, copy } = props
  const copying = copy.status === 'copying'
  const band = (
    <div className="flex flex-col gap-3 md:gap-4">
      <BackLink />
      <section
        aria-labelledby="curated-title"
        data-part="dhead"
        className="flex flex-col gap-4 lg:grid lg:grid-cols-4 lg:items-start lg:gap-x-8 lg:gap-y-0"
      >
        <div data-part="dhead/cvw" className="w-48 shrink-0 md:w-72 lg:w-auto" {...sharedObjectProps(deckCoverTransitionName(model.id), ['/curated'])}>
          <DeckCover kind="curated" part="dhead/cvw" size="hero" pair={model.pair} illustration={{ seed: model.id }} />
        </div>
        <div data-part="dhead/txt" className="flex min-w-0 flex-1 flex-col gap-2 lg:col-span-3">
          <h1 id="curated-title" lang={model.wordLang} data-part="dhead/txt/h1" data-free-name="" aria-label={model.title} className="text-balance break-keep type-display text-foreground">
            {glueLastWord(model.title)}
          </h1>
          <p data-part="dhead/txt/lead" className="type-lead text-muted-foreground">
            {t('curated.summary', { name: model.subtitle, count: model.cardCount })}
          </p>
        </div>
      </section>
    </div>
  )
  const tray = (
    <SectionSurface surface="tray" className="flex flex-col gap-4 p-4 md:p-6">
      <div data-part="dhead/cl" className="flex flex-wrap items-center gap-2">
        {model.tags.map((tag) => (
          <Badge key={tag} variant="secondary">
            {tag}
          </Badge>
        ))}
        <Badge variant="secondary">{t('curated.source', { name: model.sourceName })}</Badge>
        <Badge variant="secondary">{t('curated.version', { version: model.version })}</Badge>
      </div>
      <div className="flex flex-col gap-4 border-t border-border pt-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="min-w-0 flex-1">
          <CopyStatus copy={copy} model={model} />
        </div>
        <Button size="lg" data-part="dhead/cl-2/btn" className="w-full shrink-0 sm:w-fit" disabled={copying} onClick={props.onAdd}>
          {copying ? <Spinner data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" aria-hidden="true" />}
          {t(copying ? 'curated.adding' : 'curated.add')}
        </Button>
      </div>
    </SectionSurface>
  )
  return (
    <StagePageShell
      launchState="ready"
      band={band}
      bandClassName="px-4 pt-4 pb-14 md:px-10 md:pt-8 md:pb-20"
      tray={tray}
      bodyClassName="gap-8 pt-8 md:gap-10 md:pt-10"
    >
      <CardRows model={model} onSpeak={props.onSpeak} />
      <ConfirmDialog
        open={props.confirmOpen}
        onOpenChange={props.onConfirmOpenChange}
        title={t('curated.againTitle')}
        description={t('curated.againBody', { count: model.copies })}
        confirmLabel={t('curated.add')}
        cancelLabel={t('common.cancel')}
        onConfirm={props.onConfirmAdd}
      />
    </StagePageShell>
  )
}

export function CuratedPreviewView(props: CuratedPreviewViewProps) {
  const t = useT()
  if (props.status === 'ready' && props.model !== null) {
    return <Ready {...props} model={props.model} />
  }
  if (props.status === 'loading') {
    return (
      <StagePageShell
        launchState="loading"
        ariaBusy
        bandClassName="px-4 pt-4 pb-14 md:px-10 md:pt-8 md:pb-20"
        band={
          <div className="flex flex-col gap-3 md:gap-4">
            <BackLink />
            <div aria-hidden="true" className="flex flex-col gap-4 lg:grid lg:grid-cols-4 lg:items-start lg:gap-x-8 lg:gap-y-0">
              <Skeleton className="aspect-7/5 w-48 shrink-0 md:w-72 lg:w-auto" />
              <div className="flex min-w-0 flex-1 flex-col gap-3 lg:col-span-3">
                <Skeleton className="h-10 w-2/3" />
                <Skeleton className="h-5 w-1/2" />
              </div>
            </div>
          </div>
        }
        tray={
          <SectionSurface surface="tray" className="flex flex-col gap-4 p-4 md:p-6">
            <Skeleton aria-hidden="true" className="h-12 w-full" />
          </SectionSurface>
        }
        bodyClassName="gap-8 pt-8 md:gap-10 md:pt-10"
      >
        <div aria-busy="true">
          <p role="status" className="sr-only type-meta">
            {t('common.loading')}
          </p>
          <SectionSurface className="flex flex-col gap-3 p-5 md:p-6">
            <Skeleton aria-hidden="true" className="h-14 w-full" />
            <Skeleton aria-hidden="true" className="h-14 w-full" />
          </SectionSurface>
        </div>
      </StagePageShell>
    )
  }
  return (
    <div className={DECK_PAGE_SHELL}>
      <DeckMist />
      <div className="@container relative mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 md:px-6 md:pt-6">
        <BackLink />
        {props.status === 'error' ? (
          <SectionSurface className="p-5 md:p-6">
            <Alert variant="destructive">
              <AlertTitle>{t('curated.errorTitle')}</AlertTitle>
              <AlertDescription>{t(props.offline ? 'curated.errorOffline' : 'curated.errorBody')}</AlertDescription>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={props.onRetry}>
                  {t('common.retry')}
                </Button>
              </AlertAction>
            </Alert>
          </SectionSurface>
        ) : (
          <SectionSurface className="p-5 md:p-6">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BookOpenIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('curated.notFoundTitle')}</EmptyTitle>
                <EmptyDescription>{t('curated.notFoundBody')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <AppLink to="/curated" className={buttonVariants({ variant: 'outline' })}>
                  {t('curated.title')}
                </AppLink>
              </EmptyContent>
            </Empty>
          </SectionSurface>
        )}
      </div>
    </div>
  )
}
