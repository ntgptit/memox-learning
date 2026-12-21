import { useCallback, useState } from 'react'

import { listLanguages } from '@/features/content'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useAdminTable } from '@/shared/hooks/use-admin-table'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { TableState } from '@/shared/lib/table-state'
import { createLogger } from '@/shared/logging/logger'

import { createStoryWithIllustration, listEditorStoriesPage, type EditorStoryRow } from '../data/story-editor-rpc'
import { unpublishedChapterCount } from '../domain/story-editing'
import { STORIES_TABLE } from '../domain/story-table'
import { useStoryRowCommands } from '../hooks/use-story-row-commands'
import { useStoryRun } from '../hooks/use-story-run'
import { NewStoryDialog, PublishStoryDialog, StoryConfirmDialog } from '../ui/admin-story-dialogs'
import type { StoryRowAction } from '../ui/admin-stories-actions'
import { AdminStoriesView } from '../ui/admin-stories-view'

const log = createLogger('admin-stories')

function readStories(state: TableState) {
  const client = getSupabaseClient()
  if (client === null) return Promise.reject(new Error('no Supabase client'))
  return listEditorStoriesPage(client, state)
}

export function AdminStoriesScreen({ onOpen }: { onOpen: (storyId: string) => void }) {
  const t = useT()
  const toast = useToast()
  const table = useAdminTable(STORIES_TABLE, readStories, log)
  const [creating, setCreating] = useState(false)
  const languages = useServerRead(listLanguages, 'the languages', creating)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const tableReload = table.reload
  const reload = useCallback(() => {
    setSelected(new Set())
    tableReload()
  }, [tableReload])
  const { busy, run } = useStoryRun(reload)
  const rows = useStoryRowCommands(run)
  const changeQuery = (change: Partial<TableState>) => {
    setSelected(new Set())
    table.onQueryChange(change)
  }
  const clearQuery = () => {
    setSelected(new Set())
    table.onClear()
  }
  const [pending, setPending] = useState<StoryRowAction | null>(null)
  const close = () => setPending(null)
  const settle = (done: Promise<boolean>) => void done.then((ok) => ok && close())
  const create = (choice: { title: string; textLanguageId: number; illustrationKey: number | null }) => {
    const created = { id: '', illustrationSaved: true }
    const draft = { id: null, title: choice.title, description: '', coverAssetId: null, textLanguageId: choice.textLanguageId, translationLanguageIds: [], levelTagId: null, isLearnable: false, isCompleted: false, tagIds: [] }
    void run(
      async (client) => {
        Object.assign(created, await createStoryWithIllustration(client, draft, choice.illustrationKey))
      },
      t('admin.stories.created'),
      () => {
        setCreating(false)
        if (!created.illustrationSaved) toast.add({ title: t('common.illustrationPicker.notSaved'), type: 'info' })
        onOpen(created.id)
      },
    )
  }
  return (
    <AdminStoriesView
      {...table}
      onQueryChange={changeQuery}
      onClear={clearQuery}
      onRetry={reload}
      onCreate={() => setCreating(true)}
      onAction={setPending}
      selected={selected}
      onSelectedChange={setSelected}
      dialog={
        <>
          {creating && languages.state.status === 'ready' ? <NewStoryDialog languages={languages.state.value} pending={busy} onSubmit={create} onClose={() => setCreating(false)} /> : null}
          <RowActionDialog pending={pending} busy={busy} onClose={close} onConfirm={(action, withChapters) => settle(confirmRowAction(rows, action, withChapters))} />
        </>
      }
    />
  )
}

function confirmRowAction(rows: ReturnType<typeof useStoryRowCommands>, action: StoryRowAction, withChapters: boolean): Promise<boolean> {
  if (action.kind === 'status') return rows.setStatus(action.stories, action.status, withChapters)
  if (action.kind === 'publishChapters') return rows.publishDraftChapters(action.stories)
  return rows.remove(action.stories)
}

function deleteBody(t: ReturnType<typeof useT>, stories: readonly EditorStoryRow[], bulk: boolean): string {
  if (bulk) return t('admin.stories.bulk.deleteBody', { count: stories.length })
  return t(stories[0]?.status === 'draft' ? 'admin.stories.deleteBodyDraft' : 'admin.stories.deleteBodyPublished')
}

function RowActionDialog({ pending, busy, onClose, onConfirm }: { pending: StoryRowAction | null; busy: boolean; onClose: () => void; onConfirm: (action: StoryRowAction, withChapters: boolean) => void }) {
  const t = useT()
  if (pending === null) return null
  const confirm = () => onConfirm(pending, false)
  const many = pending.bulk
  if (pending.kind === 'status') {
    const status = t(`admin.stories.statusConfirm.${pending.status}`)
    const body = many ? `${status} ${t('admin.stories.bulk.appliesTo', { count: pending.stories.length })}` : status
    if (pending.status === 'published') {
      return <PublishStoryDialog body={body} draftChapters={unpublishedChapterCount(pending.stories)} pending={busy} onClose={onClose} onConfirm={(withChapters) => onConfirm(pending, withChapters)} />
    }
    return (
      <StoryConfirmDialog
        title={t('admin.stories.statusConfirmTitle')}
        body={body}
        confirm={t('admin.stories.statusConfirmAction')}
        destructive={pending.status === 'hidden'}
        pending={busy}
        onClose={onClose}
        onConfirm={confirm}
      />
    )
  }
  if (pending.kind === 'publishChapters') {
    const body = many ? t('admin.stories.publishChapters.bodyMany', { count: pending.stories.length }) : t('admin.stories.publishChapters.body', { title: pending.stories[0]?.title ?? '' })
    return <StoryConfirmDialog title={t('admin.stories.publishChapters.title')} body={body} confirm={t('admin.stories.publishChapters.confirm')} pending={busy} onClose={onClose} onConfirm={confirm} />
  }
  return (
    <StoryConfirmDialog
      title={many ? t('admin.stories.bulk.deleteTitle', { count: pending.stories.length }) : t('admin.stories.deleteTitle')}
      body={deleteBody(t, pending.stories, many)}
      confirm={t('admin.stories.delete')}
      destructive
      pending={busy}
      onClose={onClose}
      onConfirm={confirm}
    />
  )
}
