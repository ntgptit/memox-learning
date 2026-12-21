import { ChevronLeftIcon, HeadphonesIcon, PlusIcon, Trash2Icon, UploadIcon } from 'lucide-react'
import { useState } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useT } from '@/shared/hooks/use-t'
import { adminPageVariants, AppLink, ConfirmDialog, FileField } from '@/shared/ui'

import type { AdminAudioManagerData, AdminAudioTrackRow } from '../domain/ebook-admin-models'

import { AdminAudioSlotDialog } from './admin-ebook-sub-dialogs'

export interface AdminEbookAudioViewProps {
  status: 'loading' | 'ready' | 'notFound' | 'error'
  ebookId: string
  data: AdminAudioManagerData | null
  busy: boolean
  busyTrackKey: string | null
  onRetry: () => void
  onAddSlot: (input: { trackKey: string; label: string; chapterId: string | null }) => Promise<boolean>
  onAttachFile: (trackKey: string, file: File) => void
  onBatchFiles: (files: File[]) => void
  onDetachTrack: (trackKey: string) => Promise<boolean>
}

const AUDIO_ACCEPT = 'audio/mpeg,audio/mp4,audio/wav,audio/ogg,.mp3,.m4a,.wav,.ogg'

export function AdminEbookAudioView({
  status,
  ebookId,
  data,
  busy,
  busyTrackKey,
  onRetry,
  onAddSlot,
  onAttachFile,
  onBatchFiles,
  onDetachTrack,
}: AdminEbookAudioViewProps) {
  const t = useT()
  const [slotDialogOpen, setSlotDialogOpen] = useState(false)
  const [pendingDetach, setPendingDetach] = useState<AdminAudioTrackRow | null>(null)

  if (status === 'loading') {
    return (
      <div className={adminPageVariants()}>
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className={adminPageVariants()}>
        <Alert variant="destructive">
          <AlertTitle>{t('ebooks.admin.audio.title')}</AlertTitle>
          <AlertDescription>{t('ebooks.admin.loadError')}</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={onRetry}>{t('ebooks.shelf.retry')}</Button>
          </AlertAction>
        </Alert>
      </div>
    )
  }

  if (status === 'notFound' || data === null || data.book === null) {
    return (
      <div className={adminPageVariants()}>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HeadphonesIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{t('ebooks.admin.notFoundTitle')}</EmptyTitle>
            <EmptyDescription>{t('ebooks.admin.notFoundBody')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <AppLink to="/admin/ebooks" className={buttonVariants({ variant: 'default', size: 'default' })}>
              {t('ebooks.admin.backToList')}
            </AppLink>
          </EmptyContent>
        </Empty>
      </div>
    )
  }

  const { book, chapters, tracks } = data
  const chapterById = new Map(chapters.map((ch) => [ch.id, ch]))
  const formatDuration = (ms: number | null) =>
    ms === null ? '—' : t('ebooks.admin.audio.durationSeconds', { seconds: Math.max(1, Math.round(ms / 1000)) })

  return (
    <div className={adminPageVariants()}>
      <AppLink
        to="/admin/ebooks/$ebookId"
        params={{ ebookId }}
        className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground"
      >
        <ChevronLeftIcon aria-hidden="true" className="size-4" />
        {t('ebooks.admin.backToBook')}
      </AppLink>

      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="type-label text-muted-foreground">{book.title}</p>
          <h1 className="text-balance type-title text-foreground">{t('ebooks.admin.audio.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t('ebooks.admin.audio.subtitle')}</p>
        </div>
        <Button type="button" onClick={() => setSlotDialogOpen(true)}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('ebooks.admin.audio.addSlot')}
        </Button>
      </header>

      <section aria-labelledby="admin-audio-batch" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-raised p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 id="admin-audio-batch" className="type-heading text-foreground">
              {t('ebooks.admin.audio.batchUpload')}
            </h2>
            <p className="text-pretty type-meta text-muted-foreground">{t('ebooks.admin.audio.batchHint')}</p>
          </div>
          <FileField
            accept={AUDIO_ACCEPT}
            multiple
            busy={busy && busyTrackKey === null}
            disabled={busy || tracks.length === 0}
            name="hidden"
            label={t('ebooks.admin.audio.batchUpload')}
            aria-label={t('ebooks.admin.audio.batchUpload')}
            icon={<UploadIcon data-icon="inline-start" aria-hidden="true" />}
            onFiles={onBatchFiles}
          />
        </div>
      </section>

      {tracks.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HeadphonesIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{t('ebooks.admin.audio.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('ebooks.admin.audio.emptyBody')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" variant="outline" onClick={() => setSlotDialogOpen(true)}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {t('ebooks.admin.audio.addSlot')}
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-3 md:hidden">
            {tracks.map((track) => {
              const linked = track.chapterId === null ? null : (chapterById.get(track.chapterId) ?? null)
              const rowBusy = busy && busyTrackKey === track.trackKey
              return (
                <li key={track.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-raised p-4">
                  <div className="flex flex-col gap-1">
                    <span data-free-name="" className="type-item text-foreground">{track.trackKey}</span>
                    {track.label !== '' ? <span className="type-meta text-muted-foreground">{track.label}</span> : null}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Badge variant={track.status === 'published' ? 'accent' : 'secondary'}>
                        {t(`ebooks.admin.audio.status.${track.status}`)}
                      </Badge>
                      <span className="type-meta text-muted-foreground">{formatDuration(track.durationMs)}</span>
                      {linked !== null ? (
                        <span className="type-meta text-muted-foreground">
                          {t('ebooks.detail.chapterNumber', { number: linked.chapterNumber })}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <FileField
                      accept={AUDIO_ACCEPT}
                      busy={rowBusy}
                      disabled={busy}
                      size="sm"
                      name="hidden"
                      label={t(track.status === 'published' ? 'ebooks.admin.audio.replaceFile' : 'ebooks.admin.audio.attachFile')}
                      aria-label={`${t('ebooks.admin.audio.attachFile')} ${track.trackKey}`}
                      icon={<UploadIcon data-icon="inline-start" aria-hidden="true" />}
                      onFiles={(files) => {
                        const file = files[0]
                        if (file !== undefined) onAttachFile(track.trackKey, file)
                      }}
                    />
                    {track.status === 'published' ? (
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setPendingDetach(track)}>
                        <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                        {t('ebooks.admin.audio.detach')}
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="hidden overflow-x-auto scrollbar-none rounded-2xl border border-border bg-surface-raised md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('ebooks.admin.audio.colTrackKey')}</TableHead>
                  <TableHead>{t('ebooks.admin.audio.colLabel')}</TableHead>
                  <TableHead>{t('ebooks.admin.audio.colChapter')}</TableHead>
                  <TableHead>{t('ebooks.admin.audio.colStatus')}</TableHead>
                  <TableHead>{t('ebooks.admin.audio.colDuration')}</TableHead>
                  <TableHead className="text-right">{t('ebooks.admin.col.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tracks.map((track) => {
                  const linked = track.chapterId === null ? null : (chapterById.get(track.chapterId) ?? null)
                  const rowBusy = busy && busyTrackKey === track.trackKey
                  return (
                    <TableRow key={track.id}>
                      <TableCell data-free-name="">{track.trackKey}</TableCell>
                      <TableCell>{track.label || '—'}</TableCell>
                      <TableCell>
                        {linked !== null
                          ? t('ebooks.detail.chapterNumber', { number: linked.chapterNumber })
                          : t('ebooks.admin.audio.noChapter')}
                      </TableCell>
                      <TableCell>
                        <Badge variant={track.status === 'published' ? 'accent' : 'secondary'}>
                          {t(`ebooks.admin.audio.status.${track.status}`)}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatDuration(track.durationMs)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <FileField
                            accept={AUDIO_ACCEPT}
                            busy={rowBusy}
                            disabled={busy}
                            size="sm"
                            name="hidden"
                            label={t(track.status === 'published' ? 'ebooks.admin.audio.replaceFile' : 'ebooks.admin.audio.attachFile')}
                            aria-label={`${t('ebooks.admin.audio.attachFile')} ${track.trackKey}`}
                            icon={<UploadIcon data-icon="inline-start" aria-hidden="true" />}
                            onFiles={(files) => {
                              const file = files[0]
                              if (file !== undefined) onAttachFile(track.trackKey, file)
                            }}
                          />
                          {track.status === 'published' ? (
                            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setPendingDetach(track)}>
                              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                              {t('ebooks.admin.audio.detach')}
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <AdminAudioSlotDialog
        open={slotDialogOpen}
        chapters={chapters}
        busy={busy}
        onOpenChange={setSlotDialogOpen}
        onSubmit={onAddSlot}
      />

      <ConfirmDialog
        open={pendingDetach !== null}
        onOpenChange={(open) => { if (!open && !busy) setPendingDetach(null) }}
        title={t('ebooks.admin.audio.detachTitle')}
        description={t('ebooks.admin.audio.detachBody', { trackKey: pendingDetach?.trackKey ?? '' })}
        confirmLabel={t('ebooks.admin.audio.detachConfirm')}
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={() => {
          const target = pendingDetach
          setPendingDetach(null)
          if (target !== null) void onDetachTrack(target.trackKey)
        }}
      />
    </div>
  )
}
