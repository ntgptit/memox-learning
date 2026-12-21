import { useT } from '@/shared/hooks/use-t'
import { createLogger } from '@/shared/logging/logger'

import { archiveSource, listSourcesPage, saveSource, type ContentSource } from '../data/content-admin'
import type { SourceDraft } from '../domain/content-draft'
import { SOURCES_TABLE } from '../domain/content-table'
import { SourceRowView, SourcesView } from '../ui/sources-view'
import { ArchiveDialog, SourceFormDialog } from '../ui/taxonomy-dialogs'

import { useTaxonomyPage } from './use-taxonomy-page'
import { withClient } from './with-client'

const log = createLogger('admin-sources')
const readSources = withClient(listSourcesPage)

const BLANK_SOURCE: SourceDraft = { id: null, name: '', author: '', url: '', license: 'self_authored', licenseNote: '' }
const draftOf = (source: ContentSource): SourceDraft => ({ id: source.id, name: source.name, author: source.author ?? '', url: source.url ?? '', license: source.license, licenseNote: source.licenseNote ?? '' })

export function SourcesScreen() {
  const t = useT()
  const page = useTaxonomyPage(SOURCES_TABLE, readSources, log, () => t('admin.content.failed'))
  const { dialog, busy, close, run } = page
  const save = (draft: SourceDraft) => void run((client) => saveSource(client, draft), t('admin.content.saved'), close)
  const view =
    dialog === null ? null : dialog.kind === 'create' ? (
      <SourceFormDialog key="new" initial={BLANK_SOURCE} pending={busy} onSubmit={save} onClose={close} />
    ) : dialog.kind === 'edit' ? (
      <SourceFormDialog key={dialog.row.id} initial={draftOf(dialog.row)} pending={busy} onSubmit={save} onClose={close} />
    ) : dialog.kind === 'archive' ? (
      <ArchiveDialog
        name={dialog.row.name}
        archived={dialog.row.archived}
        pending={busy}
        onClose={close}
        onConfirm={() => void run((client) => archiveSource(client, dialog.row.id, !dialog.row.archived), t(dialog.row.archived ? 'admin.content.restored' : 'admin.content.archived'), close)}
      />
    ) : (
      <SourceRowView source={dialog.row} onClose={close} />
    )
  return <SourcesView {...page.table} onRetry={page.table.reload} {...page.handlers} dialog={view} />
}
