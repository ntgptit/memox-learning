import { ChevronRightIcon, PlusIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, DataTableRowMenu, SectionSurface } from '@/shared/ui'

import type { EditorChapter } from '../data/story-editor-rpc'
import { allowedStatuses, type StoryStatus } from '../domain/story-editing'

import { StoryStatusBadge } from './story-status-badge'

export type ChapterCommand = { kind: 'rename' | 'delete'; chapter: EditorChapter } | { kind: 'move'; chapter: EditorChapter; position: number } | { kind: 'status'; chapter: EditorChapter; status: StoryStatus }

const TO_STATUS = { draft: 'admin.stories.chapter.to.draft', published: 'admin.stories.chapter.to.published', hidden: 'admin.stories.chapter.to.hidden' } as const

export function AdminChapterList({ storyId, chapters, busy, onAdd, onCommand }: { storyId: string; chapters: readonly EditorChapter[]; busy: boolean; onAdd: () => void; onCommand: (command: ChapterCommand) => void }) {
  const t = useT()
  const { formatNumber } = useIntl()
  return (
    <section aria-labelledby="story-chapters" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 id="story-chapters" className="type-heading text-foreground">
          {t('admin.stories.chaptersHeading')}
        </h2>
        <Button variant="outline" disabled={busy} onClick={onAdd}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.stories.chapter.add')}
        </Button>
      </div>
      {chapters.length === 0 ? (
        <SectionSurface surface="outlined" className="flex flex-col gap-1 px-5 py-10 text-center">
          <p className="type-body text-foreground">{t('admin.stories.chapter.empty')}</p>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.stories.chapter.emptyHint')}</p>
        </SectionSurface>
      ) : (
        <SectionSurface density="flush" radius="lg" className="overflow-hidden">
          <ol aria-labelledby="story-chapters" className="flex flex-col divide-y divide-border">
            {chapters.map((chapter) => (
              <li key={chapter.id} className="flex min-w-0 items-center gap-2 pr-2 motion-safe:transition-colors hover:bg-chip">
                <AppLink to="/admin/stories/$storyId/chapters/$chapterId" params={{ storyId, chapterId: chapter.id }} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 md:pl-5">
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span data-free-name="" className="text-pretty type-item text-foreground">{chapter.title}</span>
                    <span className="type-meta text-muted-foreground">{t('admin.stories.chapter.meta', { position: formatNumber(chapter.position), words: formatNumber(chapter.wordCount) })}</span>
                    <span className="flex">
                      <StoryStatusBadge status={chapter.status} />
                    </span>
                  </span>
                  <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
                </AppLink>
                <DataTableRowMenu label={t('admin.stories.chapter.actions', { title: chapter.title })} disabled={busy}>
                  <DropdownMenuItem onClick={() => onCommand({ kind: 'rename', chapter })}>{t('admin.stories.chapter.rename')}</DropdownMenuItem>
                  <DropdownMenuItem disabled={chapter.position <= 1} onClick={() => onCommand({ kind: 'move', chapter, position: chapter.position - 1 })}>
                    {t('admin.stories.chapter.moveUp')}
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={chapter.position >= chapters.length} onClick={() => onCommand({ kind: 'move', chapter, position: chapter.position + 1 })}>
                    {t('admin.stories.chapter.moveDown')}
                  </DropdownMenuItem>
                  {allowedStatuses(chapter.status, chapter.firstPublishedAt !== null).map((status) => (
                    <DropdownMenuItem key={status} onClick={() => onCommand({ kind: 'status', chapter, status })}>
                      {t(TO_STATUS[status])}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => onCommand({ kind: 'delete', chapter })}>
                    {t('admin.stories.chapter.delete')}
                  </DropdownMenuItem>
                </DataTableRowMenu>
              </li>
            ))}
          </ol>
        </SectionSurface>
      )}
    </section>
  )
}
