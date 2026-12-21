import { useState } from 'react'

import { useFrameTitle } from '@/shared/hooks/use-frame-title'

import type { AdminEbookChapterRow } from '../domain/ebook-admin-models'
import { useAdminEbookDetail } from '../hooks/use-admin-ebook-detail'
import { AdminBookDialog } from '../ui/admin-ebook-dialogs'
import { AdminChapterMetaDialog } from '../ui/admin-ebook-sub-dialogs'
import { AdminEbookDetailView } from '../ui/admin-ebook-detail-view'

type DialogState =
  | { kind: 'book' }
  | { kind: 'chapter'; initial: AdminEbookChapterRow | null }
  | null

export function AdminEbookDetailScreen({ ebookId }: { ebookId: string }) {
  const { status, data, busy, reload, saveBook, setTranslationLanguage, saveChapter } = useAdminEbookDetail(ebookId)
  const [dialogState, setDialogState] = useState<DialogState>(null)
  useFrameTitle(data?.book?.title)

  const nextChapterNumber =
    data !== null && data.chapters.length > 0
      ? Math.max(...data.chapters.map((row) => row.chapterNumber)) + 1
      : 1

  const dialog =
    dialogState === null || data === null || data.book === null ? null : dialogState.kind === 'book' ? (
      <AdminBookDialog
        initial={data.book}
        seriesList={data.allSeries}
        languages={data.languages}
        busy={busy}
        onClose={() => setDialogState(null)}
        onSubmit={saveBook}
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
