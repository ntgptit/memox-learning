import { BookOpenIcon, ChevronLeftIcon, FileWarningIcon, RefreshCwIcon, WifiOffIcon } from 'lucide-react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, AppLink, SectionSurface } from '@/shared/ui'

export interface EbookReaderStateViewProps {
  status: 'loading' | 'error' | 'notFound' | 'offline' | 'syncing' | 'needsAppUpdate' | 'invalidDocument'
  onReloadApp?: () => void
  ebookId: string
  onRetry: () => void
}

function reloadPage(): void {
  window.location.reload()
}

export function EbookReaderStateView({ status, ebookId, onRetry, onReloadApp = reloadPage }: EbookReaderStateViewProps) {
  const t = useT()
  const backLink = (
    <AppLink
      to="/ebooks/$ebookId"
      params={{ ebookId }}
      className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground"
    >
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      {t('ebooks.reader.backToBook')}
    </AppLink>
  )

  if (status === 'needsAppUpdate' || status === 'invalidDocument') {
    const needsUpdate = status === 'needsAppUpdate'
    return (
      <div data-reader-state={status} className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 md:px-6 md:py-8">
        {backLink}
        <SectionSurface radius="lg" density="flush" className="px-0 py-6 sm:p-6 md:p-8">
          <Empty className="p-0 text-wrap md:p-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                {needsUpdate ? <RefreshCwIcon aria-hidden="true" /> : <FileWarningIcon aria-hidden="true" />}
              </EmptyMedia>
              <EmptyTitle>{t(needsUpdate ? 'ebooks.reader.needsAppUpdateTitle' : 'ebooks.reader.invalidDocumentTitle')}</EmptyTitle>
              <EmptyDescription>{t(needsUpdate ? 'ebooks.reader.needsAppUpdateBody' : 'ebooks.reader.invalidDocumentBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant={needsUpdate ? 'default' : 'outline'} onClick={needsUpdate ? onReloadApp : onRetry}>
                {t(needsUpdate ? 'ebooks.reader.reload' : 'ebooks.shelf.retry')}
              </Button>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      </div>
    )
  }

  if (status === 'loading') {
    return (
      <div role="status" aria-busy="true" aria-label={t('common.loading')} className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 md:px-6 md:py-8">
        <span className="sr-only type-meta">{t('common.loading')}</span>
        <SectionSurface radius="lg" className="flex flex-col gap-4 p-6 md:p-8">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-32" />
          <Skeleton className="h-64" />
        </SectionSurface>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 md:px-6 md:py-8">
        {backLink}
        <SectionSurface radius="lg" className="p-6">
          <Alert variant="destructive">
            <AlertTitle>{t('ebooks.reader.loadError')}</AlertTitle>
            <AlertDescription>{t('ebooks.reader.loadErrorBody')}</AlertDescription>
            <AlertAction>
              <Button size="sm" variant="outline" onClick={onRetry}>
                {t('ebooks.shelf.retry')}
              </Button>
            </AlertAction>
          </Alert>
        </SectionSurface>
      </div>
    )
  }

  if (status === 'notFound') {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 md:px-6 md:py-8">
        <SectionSurface radius="lg" density="flush" className="px-0 py-6 sm:p-6 md:p-8">
          <Empty className="p-0 text-wrap md:p-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookOpenIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t('ebooks.reader.notFoundTitle')}</EmptyTitle>
              <EmptyDescription>{t('ebooks.reader.notFoundBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink to="/ebooks" className={buttonVariants({ variant: 'default', size: 'default' })}>
                {t('ebooks.detail.backToShelf')}
              </AppLink>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      </div>
    )
  }

  if (status === 'offline') {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 md:px-6 md:py-8">
        {backLink}
        <SectionSurface radius="lg" density="flush" className="px-0 py-6 sm:p-6 md:p-8">
          <Empty className="p-0 text-wrap md:p-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <WifiOffIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t('ebooks.reader.offlineRequiredTitle')}</EmptyTitle>
              <EmptyDescription>{t('ebooks.reader.offlineRequiredBody')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <ActionGroup className="gap-3">
                <Button variant="default" size="default" onClick={onRetry}>
                  {t('ebooks.shelf.retry')}
                </Button>
                <AppLink
                  to="/ebooks/$ebookId"
                  params={{ ebookId }}
                  className={buttonVariants({ variant: 'outline', size: 'default' })}
                >
                  {t('ebooks.reader.backToBook')}
                </AppLink>
              </ActionGroup>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 md:px-6 md:py-8">
      {backLink}
      <SectionSurface radius="lg" density="flush" className="px-0 py-6 sm:p-6 md:p-8">
        <Empty className="p-0 text-wrap md:p-0">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookOpenIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{t('ebooks.reader.syncingTitle')}</EmptyTitle>
            <EmptyDescription>{t('ebooks.reader.syncingBody')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={onRetry}>
              {t('ebooks.shelf.retry')}
            </Button>
          </EmptyContent>
        </Empty>
      </SectionSurface>
    </div>
  )
}
