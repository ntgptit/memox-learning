import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, DownloadIcon, Trash2Icon } from 'lucide-react'

import { Button, buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { ActionGroup, AppLink, ObjectCompact } from '@/shared/ui'

import { computeBookExercisePct } from '../domain/ebook-exercise-progress'
import type { EbookDetailData } from '../domain/ebook-models'

import { EbookBookCover } from './ebook-shelf-card'
import { EBOOK_STAGE_PILL, EbookStage } from './ebook-stage'

export interface EbookDetailBandProps {
  detail: EbookDetailData
  coverUrl: string | null
  libraryBusy: boolean
  downloadedOnDevice: boolean
  resumeChapterId: string | null
  isResuming: boolean
  onDownloadOffline: () => void
  onRequestRemoveDownload: () => void
}

export function EbookDetailBand({
  detail,
  coverUrl,
  libraryBusy,
  downloadedOnDevice,
  resumeChapterId,
  isResuming,
  onDownloadOffline,
  onRequestRemoveDownload,
}: EbookDetailBandProps) {
  const t = useT()
  const { ebook, chapters, seriesDescription } = detail
  const percent = clampPercent(ebook.completionPct)
  const exerciseTotal = ebook.exerciseTotal ?? 0
  const exerciseChecked = Math.min(exerciseTotal, ebook.exerciseChecked ?? 0)
  const exercisePct = computeBookExercisePct(exerciseChecked, exerciseTotal)
  const hasProgress = percent > 0 || exerciseChecked > 0
  const isDownloaded = ebook.inLibrary && downloadedOnDevice
  const isInLibraryPending = ebook.inLibrary && !downloadedOnDevice
  const cover = <EbookBookCover book={ebook} coverUrl={coverUrl ?? undefined} size="l" hideLevel />
  const chapterMeta = t('ebooks.shelf.chapterCount', { count: chapters.length })
  const mobileLead = ebook.level ? `${ebook.level} · ${chapterMeta}` : chapterMeta
  const statusLabel = isDownloaded
    ? t('ebooks.shelf.inLibrary')
    : isInLibraryPending
      ? t('ebooks.shelf.inLibraryPending')
      : t('ebooks.detail.onlineStatus')

  return (
    <EbookStage part="band" labelledBy="ebook-detail-title">
      <div className="flex flex-col px-4 pt-4 pb-5 md:px-10 md:pt-7 md:pb-10">
        <AppLink
          data-part="band/more"
          to="/ebooks"
          className="inline-flex min-h-11 items-center gap-1 self-start text-muted-foreground type-label hover:text-foreground max-md:hidden"
        >
          <ChevronLeftIcon aria-hidden="true" className="size-4" />
          {t('ebooks.detail.backToShelf')}
        </AppLink>

        <div data-part="band/shero" className="flex flex-col gap-4 md:flex-row md:items-center md:gap-10 md:pt-3 lg:gap-12">
          <div data-part="band/shero/bkw" className="self-start max-md:hidden">
            {cover}
          </div>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-start gap-4">
              <ObjectCompact fit="upright" className="md:hidden">
                {cover}
              </ObjectCompact>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <ul data-part="band/shero/cl" aria-label={t('ebooks.detail.facts')} className="flex flex-wrap gap-2">
                  {ebook.seriesTitle !== '' ? (
                    <li className="max-md:hidden">
                      <span className={EBOOK_STAGE_PILL}>{ebook.seriesTitle}</span>
                    </li>
                  ) : null}
                  {ebook.level ? (
                    <li className="max-md:hidden">
                      <span className={EBOOK_STAGE_PILL}>{ebook.level}</span>
                    </li>
                  ) : null}
                  <li className="max-md:hidden">
                    <span className={EBOOK_STAGE_PILL}>{chapterMeta}</span>
                  </li>
                  <li>
                    <span className={EBOOK_STAGE_PILL}>
                      {isDownloaded ? <CheckIcon aria-hidden="true" className="size-4" /> : null}
                      {statusLabel}
                    </span>
                  </li>
                </ul>

                <h1
                  data-part="band/shero/h1"
                  id="ebook-detail-title"
                  data-free-name=""
                  className="break-keep type-display text-foreground"
                >
                  {ebook.title}
                </h1>

                <p data-part="band/shero/lead" className="text-muted-foreground type-lead md:hidden">
                  {mobileLead}
                </p>
              </div>
            </div>

            {seriesDescription ? (
              <p data-part="band/shero/body" className="mt-3 max-w-150 text-muted-foreground type-body max-md:line-clamp-2 md:mt-4">
                {seriesDescription}
              </p>
            ) : null}

            {hasProgress ? (
              exerciseTotal > 0 ? (
                <div className="mt-3 flex max-w-105 flex-col gap-2 md:mt-4">
                  <div className="flex items-center gap-3">
                    <Progress
                      value={percent}
                      size="sm"
                      aria-label={t('ebooks.progress.reading', { percent })}
                      className="min-w-0 flex-1 gap-0"
                    />
                    <span aria-hidden="true" className="shrink-0 text-muted-foreground type-meta tabular-nums">
                      {t('ebooks.progress.reading', { percent })}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Progress
                      value={exercisePct}
                      size="sm"
                      aria-label={t('ebooks.progress.exercises', { checked: exerciseChecked, total: exerciseTotal })}
                      className="min-w-0 flex-1 gap-0"
                    />
                    <span aria-hidden="true" className="shrink-0 text-muted-foreground type-meta tabular-nums">
                      {t('ebooks.progress.exercises', { checked: exerciseChecked, total: exerciseTotal })}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-3 md:mt-4">
                  <Progress
                    value={percent}
                    size="sm"
                    aria-label={t('ebooks.progress.percent', { percent })}
                    className="min-w-0 max-w-72 flex-1 gap-0"
                  />
                  <span aria-hidden="true" className="shrink-0 text-muted-foreground type-meta tabular-nums">
                    {t('ebooks.progress.percent', { percent })}
                  </span>
                </div>
              )
            ) : null}

            <div data-part="band/shero/cl-2" className="mt-4 flex flex-col gap-3 md:mt-6 md:flex-row md:items-center">
              {resumeChapterId !== null ? (
                <AppLink
                  data-part="band/shero/cl-2/btn"
                  to="/ebooks/$ebookId/chapters/$chapterId"
                  params={{ ebookId: ebook.id, chapterId: resumeChapterId }}
                  className={buttonVariants({ size: 'lg', className: 'w-full md:w-auto' })}
                >
                  {t(isResuming ? 'ebooks.detail.resumeReading' : 'ebooks.detail.startReading')}
                  <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
                </AppLink>
              ) : null}
              <ActionGroup className="w-full md:w-auto">
                {!ebook.inLibrary || !downloadedOnDevice ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    disabled={libraryBusy}
                    onClick={onDownloadOffline}
                    className="w-full flex-1 md:w-auto md:flex-none"
                  >
                    {libraryBusy ? (
                      <Spinner data-icon="inline-start" />
                    ) : (
                      <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                    )}
                    {t(ebook.inLibrary ? 'ebooks.download.finish' : 'ebooks.detail.addToLibrary')}
                  </Button>
                ) : null}
                {ebook.inLibrary ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="default"
                    disabled={libraryBusy}
                    onClick={onRequestRemoveDownload}
                    className="w-full flex-1 md:w-auto md:flex-none"
                  >
                    <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                    {t('ebooks.detail.removeFromLibrary')}
                  </Button>
                ) : null}
              </ActionGroup>
            </div>
          </div>
        </div>
      </div>
    </EbookStage>
  )
}
