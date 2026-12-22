import { EllipsisIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, AppLink, SectionSurface } from '@/shared/ui'

import type { EditorStoryRow } from '../data/story-editor-rpc'
import { hasUnpublishedChapters, type StoryStatus } from '../domain/story-editing'

export type StoryRowAction = { stories: readonly EditorStoryRow[]; bulk: boolean } & ({ kind: 'status'; status: StoryStatus } | { kind: 'publishChapters' } | { kind: 'delete' })

type OnAction = (action: StoryRowAction) => void


export function StoryRowMenu({ story, onAction }: { story: EditorStoryRow; onAction: OnAction }) {
  const t = useT()
  const nextStatus: StoryStatus = story.status === 'published' ? 'hidden' : 'published'
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t('admin.stories.row.actions', { title: story.title })} />}>
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuItem render={<AppLink to="/admin/stories/$storyId" params={{ storyId: story.id }} />}>{t('admin.stories.row.open')}</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => onAction({ kind: 'status', stories: [story], bulk: false, status: nextStatus })}>{t(`admin.stories.to.${nextStatus}`)}</DropdownMenuItem>
          <DropdownMenuItem disabled={!hasUnpublishedChapters(story)} onClick={() => onAction({ kind: 'publishChapters', stories: [story], bulk: false })}>
            {t('admin.stories.row.publishChapters')}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onClick={() => onAction({ kind: 'delete', stories: [story], bulk: false })}>
            {t('admin.stories.delete')}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function StoryBulkBar({ ticked, onClear, onAction }: { ticked: readonly EditorStoryRow[]; onClear: () => void; onAction: OnAction }) {
  const t = useT()
  if (ticked.length === 0) return null
  const toPublish = ticked.filter((story) => story.status !== 'published')
  const toHide = ticked.filter((story) => story.status === 'published')
  const withDrafts = ticked.filter(hasUnpublishedChapters)
  return (
    <SectionSurface surface="outlined" density="compact" role="region" aria-label={t('common.table.bulkActions')} className="flex flex-col gap-2 bg-muted md:flex-row md:items-center md:gap-4">
      <p className="type-meta text-foreground md:flex-1">{t('common.table.selected', { count: ticked.length })}</p>
      <ActionGroup className="flex-wrap gap-2 md:w-auto">
        <Button variant="ghost" onClick={onClear}>
          {t('common.table.clearSelection')}
        </Button>
        <Button variant="outline" disabled={toPublish.length === 0} onClick={() => onAction({ kind: 'status', stories: toPublish, bulk: true, status: 'published' })}>
          {t('admin.stories.to.published')}
        </Button>
        <Button variant="outline" disabled={toHide.length === 0} onClick={() => onAction({ kind: 'status', stories: toHide, bulk: true, status: 'hidden' })}>
          {t('admin.stories.to.hidden')}
        </Button>
        <Button variant="outline" disabled={withDrafts.length === 0} onClick={() => onAction({ kind: 'publishChapters', stories: withDrafts, bulk: true })}>
          {t('admin.stories.row.publishChapters')}
        </Button>
        <Button variant="outline" onClick={() => onAction({ kind: 'delete', stories: ticked, bulk: true })}>
          {t('admin.stories.delete')}
        </Button>
      </ActionGroup>
    </SectionSurface>
  )
}
