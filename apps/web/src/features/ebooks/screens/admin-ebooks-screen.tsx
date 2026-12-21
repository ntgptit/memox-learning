import { useState } from 'react'

import type { AdminEbookRow, AdminEbookSeriesRow } from '../domain/ebook-admin-models'
import { useAdminEbooks } from '../hooks/use-admin-ebooks'
import { AdminBookDialog, AdminSeriesDialog } from '../ui/admin-ebook-dialogs'
import { AdminEbooksListView } from '../ui/admin-ebooks-list-view'

type DialogState =
  | { kind: 'series'; initial: AdminEbookSeriesRow | null }
  | { kind: 'book'; initial: AdminEbookRow | null }
  | null

export function AdminEbooksScreen() {
  const { status, data, busy, reload, saveSeries, saveBook } = useAdminEbooks()
  const [dialogState, setDialogState] = useState<DialogState>(null)

  const dialog =
    dialogState === null || data === null ? null : dialogState.kind === 'series' ? (
      <AdminSeriesDialog
        initial={dialogState.initial}
        languages={data.languages}
        busy={busy}
        onClose={() => setDialogState(null)}
        onSubmit={saveSeries}
      />
    ) : (
      <AdminBookDialog
        initial={dialogState.initial}
        seriesList={data.series}
        languages={data.languages}
        busy={busy}
        onClose={() => setDialogState(null)}
        onSubmit={saveBook}
      />
    )

  return (
    <AdminEbooksListView
      status={status}
      data={data}
      onRetry={reload}
      onNewSeries={() => setDialogState({ kind: 'series', initial: null })}
      onEditSeries={(series) => setDialogState({ kind: 'series', initial: series })}
      onNewBook={() => setDialogState({ kind: 'book', initial: null })}
      onEditBook={(book) => setDialogState({ kind: 'book', initial: book })}
      dialog={dialog}
    />
  )
}
