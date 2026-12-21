import { BookOpenIcon, WifiOffIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { languageDisplayName } from '@/shared/lib/language-name'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, ConfirmDialog } from '@/shared/ui'

import type { EbookDetailData } from '../domain/ebook-models'

import { EbookChapterList } from './ebook-chapter-list'
import { EbookDetailBand } from './ebook-detail-band'
import { EbookStage } from './ebook-stage'

const SHELL = 'relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16'
const PAGE = 'mx-auto flex w-full max-w-312 flex-col px-4 md:px-6'
const BENTO_CARD = 'rounded-4xl border border-border bg-surface-raised shadow-card-rest'

export interface EbookDetailViewProps {
  status: 'loading' | 'ready' | 'notFound' | 'offline' | 'error'
  detail: EbookDetailData | null
  coverUrl: string | null
  libraryBusy: boolean
  downloadedOnDevice?: boolean
  removeConfirmOpen: boolean
  selectedLanguageId: number | null
  resumeChapterId: string | null
  isResuming: boolean
  onSelectLanguage: (languageId: number) => void
  onDownloadOffline: () => void
  onRequestRemoveDownload: () => void
  onConfirmRemoveDownload: () => void
  onCancelRemoveDownload: () => void
  onRetry: () => void
}

function EbookDetailSkeleton() {
  const t = useT()
  return (
    <div data-launch-state="loading" role="status" aria-busy="true" aria-label={t('common.loading')} className={SHELL}>
      <EbookStage>
        <div className="flex flex-col gap-5 px-4 pt-5 pb-6 md:flex-row md:items-center md:gap-10 md:px-10 md:pt-8 md:pb-10 lg:gap-12">
          <Skeleton className="hidden h-84 w-60 shrink-0 md:block" />
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-9 w-2/3 md:h-12" />
            <Skeleton className="h-4 w-full max-w-120" />
            <Skeleton className="h-12 w-48" />
          </div>
        </div>
      </EbookStage>
      <div className={cn(PAGE, 'gap-6 pt-6 md:pt-8')}>
        <div className={cn(BENTO_CARD, 'flex flex-col gap-3 p-4 md:p-6')}>
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      </div>
    </div>
  )
}

export function EbookDetailView({
  status,
  detail,
  coverUrl,
  libraryBusy,
  downloadedOnDevice = true,
  removeConfirmOpen,
  selectedLanguageId,
  resumeChapterId,
  isResuming,
  onSelectLanguage,
  onDownloadOffline,
  onRequestRemoveDownload,
  onConfirmRemoveDownload,
  onCancelRemoveDownload,
  onRetry,
}: EbookDetailViewProps) {
  const t = useT()
  const { locale } = useIntl()

  if (status === 'loading') return <EbookDetailSkeleton />

  if (status === 'error') {
    return (
      <div data-launch-state="error" className={SHELL}>
        <div className={cn(PAGE, 'pt-6')}>
          <div className={cn(BENTO_CARD, 'p-6')}>
            <Alert variant="destructive">
              <AlertTitle>{t('ebooks.detail.loadError')}</AlertTitle>
              <AlertDescription>{t('ebooks.detail.loadErrorBody')}</AlertDescription>
              <AlertAction>
                <Button size="sm" variant="outline" onClick={onRetry}>
                  {t('ebooks.shelf.retry')}
                </Button>
              </AlertAction>
            </Alert>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'offline') {
    return (
      <div data-launch-state="ready" className={SHELL}>
        <div className={cn(PAGE, 'pt-6')}>
          <h1 className="sr-only type-title">{t('ebooks.title')}</h1>
          <div className="md:rounded-4xl md:border md:border-border md:bg-surface-raised md:p-10 md:shadow-card-rest">
            <Empty className="md:p-0">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <WifiOffIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('ebooks.detail.offlineRequiredTitle')}</EmptyTitle>
                <EmptyDescription>{t('ebooks.detail.offlineRequiredBody')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <ActionGroup>
                  <Button variant="default" onClick={onRetry}>
                    {t('ebooks.shelf.retry')}
                  </Button>
                  <AppLink to="/ebooks" className={buttonVariants({ variant: 'outline', size: 'default' })}>
                    {t('ebooks.detail.backToShelf')}
                  </AppLink>
                </ActionGroup>
              </EmptyContent>
            </Empty>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'notFound' || detail === null) {
    return (
      <div data-launch-state="ready" className={SHELL}>
        <div className={cn(PAGE, 'pt-6')}>
          <h1 className="sr-only type-title">{t('ebooks.title')}</h1>
          <div className="md:rounded-4xl md:border md:border-border md:bg-surface-raised md:p-10 md:shadow-card-rest">
            <Empty className="md:p-0">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BookOpenIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('ebooks.detail.notFoundTitle')}</EmptyTitle>
                <EmptyDescription>{t('ebooks.detail.notFoundBody')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <AppLink to="/ebooks" className={buttonVariants({ variant: 'outline', size: 'default' })}>
                  {t('ebooks.detail.backToShelf')}
                </AppLink>
              </EmptyContent>
            </Empty>
          </div>
        </div>
      </div>
    )
  }

  const { ebook, chapters, translationLanguages } = detail
  const languageItems = translationLanguages.map((lang) => ({
    value: String(lang.languageId),
    label: languageDisplayName(lang.code, locale, lang.name),
  }))

  return (
    <div data-launch-state="ready" className={SHELL}>
      <EbookDetailBand
        detail={detail}
        coverUrl={coverUrl}
        libraryBusy={libraryBusy}
        downloadedOnDevice={downloadedOnDevice}
        resumeChapterId={resumeChapterId}
        isResuming={isResuming}
        onDownloadOffline={onDownloadOffline}
        onRequestRemoveDownload={onRequestRemoveDownload}
      />

      <div className={cn(PAGE, 'gap-6 pt-6 md:gap-8 md:pt-8')}>
        <section aria-labelledby="ebook-toc-heading" className={cn(BENTO_CARD, 'p-4 md:p-6')}>
          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between md:pb-5">
            <h2 id="ebook-toc-heading" className="type-heading text-foreground">
              {t('ebooks.detail.tocTitle')}
            </h2>

            {languageItems.length > 0 && selectedLanguageId !== null ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <span className="shrink-0 type-label text-muted-foreground">
                  {t('ebooks.detail.languageLabel')}
                </span>
                <Select
                  items={languageItems}
                  value={String(selectedLanguageId)}
                  onValueChange={(next: string | null) => {
                    if (next !== null) onSelectLanguage(Number(next))
                  }}
                >
                  <SelectTrigger size="sm" aria-label={t('ebooks.detail.languageLabel')} className="w-full sm:w-44">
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
          </div>

          {chapters.length === 0 ? (
            <div className="py-6">
              <Empty className="p-0 md:p-0">
                <EmptyHeader>
                  <EmptyTitle>{t('ebooks.detail.tocTitle')}</EmptyTitle>
                  <EmptyDescription>{t('ebooks.detail.emptyChapters')}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          ) : (
            <EbookChapterList
              ebookId={ebook.id}
              chapters={chapters}
              activeChapterId={isResuming ? resumeChapterId : null}
            />
          )}
        </section>
      </div>

      <ConfirmDialog
        open={removeConfirmOpen}
        onOpenChange={(open) => {
          if (!open) onCancelRemoveDownload()
        }}
        title={t('ebooks.detail.removeDownloadTitle')}
        description={t('ebooks.detail.removeDownloadBody')}
        confirmLabel={t('ebooks.detail.removeDownloadConfirm')}
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={onConfirmRemoveDownload}
      />
    </div>
  )
}
