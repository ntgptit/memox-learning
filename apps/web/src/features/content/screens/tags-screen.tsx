import { errorCode } from '@/shared/errors/error-code'
import { useT } from '@/shared/hooks/use-t'
import { createLogger } from '@/shared/logging/logger'

import { archiveTag, listTagsPage, saveTag, type ContentTag } from '../data/content-admin'
import type { TagDraft } from '../domain/content-draft'
import { TAGS_TABLE } from '../domain/content-table'
import { ArchiveDialog, TagFormDialog } from '../ui/taxonomy-dialogs'
import { TagRowView, TagsView } from '../ui/tags-view'

import { useTaxonomyPage } from './use-taxonomy-page'
import { withClient } from './with-client'

const log = createLogger('admin-tags')
const readTags = withClient(listTagsPage)

const BLANK_TAG: TagDraft = { id: null, kind: 'topic', slug: '', name: '', sortOrder: 0 }
const draftOf = (tag: ContentTag): TagDraft => ({ id: tag.id, kind: tag.kind, slug: tag.slug, name: tag.name, sortOrder: tag.sortOrder })

export function TagsScreen() {
  const t = useT()
  const page = useTaxonomyPage(TAGS_TABLE, readTags, log, (error) => t(errorCode(error) === '23505' ? 'admin.content.tags.slugTaken' : 'admin.content.failed'))
  const { dialog, busy, close, run } = page
  const save = (draft: TagDraft) => void run((client) => saveTag(client, draft), t('admin.content.saved'), close)
  const view =
    dialog === null ? null : dialog.kind === 'create' ? (
      <TagFormDialog key="new" initial={BLANK_TAG} pending={busy} onSubmit={save} onClose={close} />
    ) : dialog.kind === 'edit' ? (
      <TagFormDialog key={dialog.row.id} initial={draftOf(dialog.row)} pending={busy} onSubmit={save} onClose={close} />
    ) : dialog.kind === 'archive' ? (
      <ArchiveDialog
        name={dialog.row.name}
        archived={dialog.row.archived}
        pending={busy}
        onClose={close}
        onConfirm={() => void run((client) => archiveTag(client, dialog.row.id, !dialog.row.archived), t(dialog.row.archived ? 'admin.content.restored' : 'admin.content.archived'), close)}
      />
    ) : (
      <TagRowView tag={dialog.row} onClose={close} />
    )
  return <TagsView {...page.table} onRetry={page.table.reload} {...page.handlers} dialog={view} />
}
