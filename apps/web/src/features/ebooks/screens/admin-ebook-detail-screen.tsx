import { useState } from 'react'
import { useIntl } from 'react-intl'

import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { languageDisplayName } from '@/shared/lib/language-name'

import { bookPublishReadiness } from '../domain/book-publish-readiness'
import type { AdminEbookChapterRow } from '../domain/ebook-admin-models'
import { useAdminEbookDetail } from '../hooks/use-admin-ebook-detail'
import { AdminBookDialog } from '../ui/admin-ebook-dialogs'
import { AdminChapterMetaDialog } from '../ui/admin-ebook-sub-dialogs'
import { AdminEbookDetailView } from '../ui/admin-ebook-detail-view'
import { AdminEbookPublishDialog } from '../ui/admin-ebook-publish-dialog'

type DialogState =
  | { kind: 'book' }
  | { kind: 'publish' }
  | { kind: 'chapter'; initial: AdminEbookChapterRow | null }
  | null

export function AdminEbookDetailScreen({ ebookId }: { ebookId: string }) {
  const { status, data, busy, reload, saveBook, publishBook, setTranslationLanguage, saveChapter } = useAdminEbookDetail(ebookId)
  const { locale } = useIntl()
  const [dialogState, setDialogState] = useState<DialogState>(null)
  useFrameTitle(data?.book?.title)

  const nextChapterNumber =
    data !== null && data.chapters.length > 0
      ? Math.max(...data.chapters.map((row) => row.chapterNumber)) + 1
      : 1

  const readiness = data === null ? null : bookPublishReadiness(data)
  const languageLabel = (languageId: number) => {
    const language = data?.languages.find((row) => row.id === languageId)
    return language === undefined ? String(languageId) : languageDisplayName(language.code, locale, language.name)
  }
  const confirmPublish = async () => {
    if (await publishBook()) setDialogState(null)
  }

  const dialog =
    dialogState === null || data === null || data.book === null || readiness === null ? null : dialogState.kind === 'book' ? (
      <AdminBookDialog
        initial={data.book}
        seriesList={data.allSeries}
        languages={data.languages}
        busy={busy}
        onClose={() => setDialogState(null)}
        onSubmit={saveBook}
      />
    ) : dialogState.kind === 'publish' ? (
      <AdminEbookPublishDialog
        title={data.book.title}
        accessMode={data.book.accessMode}
        readiness={readiness}
        languageLabel={languageLabel}
        busy={busy}
        onClose={() => setDialogState(null)}
        onConfirm={() => { void confirmPublish() }}
      />
    ) : (
      <AdminChapterMetaDialog
        ebookId={data.book.id}
        initial={dialogState.initial}
        nextChapterNumber={nextChapterNumber}
        busy={busy}
        onClose={() => setDialogState(null)}
        onSubmit={saveChapter}
      />
    )

  return (
    <AdminEbookDetailView
      status={status}
      data={data}
      busy={busy}
      onRetry={reload}
      readyToPublish={readiness?.canPublish ?? false}
      onPublishBook={() => setDialogState({ kind: 'publish' })}
      onEditBook={() => setDialogState({ kind: 'book' })}
      onSetTranslationLanguage={(languageId, nextStatus, position) => {
        void setTranslationLanguage(languageId, nextStatus, position)
      }}
      onNewChapter={() => setDialogState({ kind: 'chapter', initial: null })}
      onEditChapter={(chapter) => setDialogState({ kind: 'chapter', initial: chapter })}
      dialog={dialog}
    />
  )
}
