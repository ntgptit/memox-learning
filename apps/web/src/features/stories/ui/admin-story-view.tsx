import { ArrowLeftIcon, EllipsisIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { AdminPageShell, AppLink, SectionSurface } from '@/shared/ui'

import type { EditorStory } from '../data/story-editor-rpc'
import { allowedStatuses, type StoryStatus } from '../domain/story-editing'

import { StoryStatusBadge } from './story-status-badge'

const TO_STATUS = { draft: 'admin.stories.to.draft', published: 'admin.stories.to.published', hidden: 'admin.stories.to.hidden' } as const

export interface AdminStoryViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  story: EditorStory | null
  busy: boolean
  onRetry: () => void
  onStatus: (status: StoryStatus) => void
  onDelete: () => void
  form: ReactNode
  chapters: ReactNode
  decks: ReactNode
  dialogs: ReactNode
}

function Frame({ children }: { children: ReactNode }) {
  const t = useT()
  return (
    <AdminPageShell kind="detail">
      <AppLink to="/admin/stories" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}>
        <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.stories.backToList')}
      </AppLink>
      {children}
    </AdminPageShell>
  )
}

export function AdminStoryView({ status, story, busy, onRetry, onStatus, onDelete, form, chapters, decks, dialogs }: AdminStoryViewProps) {
  const t = useT()
  if (status !== 'ready' || story === null) {
    return (
      <Frame>
        {status === 'loading' ? (
          <SectionSurface role="status" aria-label={t('common.loading')} className="flex flex-col gap-4 p-5 md:p-6">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-96" />
          </SectionSurface>
        ) : (
          <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
            {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
            <AlertTitle>{t('admin.stories.loadFailed')}</AlertTitle>
            {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
            <AlertAction>
              <Button variant="outline" size="sm" onClick={onRetry}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {t('common.retry')}
              </Button>
            </AlertAction>
          </Alert>
        )}
      </Frame>
    )
  }
  return (
    <Frame>
      <header data-part="ph" className="flex flex-col items-start gap-4 xl:flex-row xl:items-end xl:justify-between xl:gap-6">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 data-free-name="" className="text-balance break-words type-title text-foreground md:max-lg:type-heading">{story.draft.title}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <StoryStatusBadge status={story.status} />
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" disabled={busy} />}>
            <EllipsisIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.stories.actions')}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              {allowedStatuses(story.status, story.firstPublishedAt !== null).map((next) => (
                <DropdownMenuItem key={next} onClick={() => onStatus(next)}>
                  {t(TO_STATUS[next])}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onClick={onDelete}>
                {t('admin.stories.delete')}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <div className="grid min-w-0 grid-cols-1 gap-8 xl:grid-cols-12 xl:items-start">
        <div className="@container min-w-0 xl:col-span-7">
          <SectionSurface radius="lg" className="p-5 md:p-6">
            {form}
          </SectionSurface>
        </div>
        <div className="@container flex min-w-0 flex-col gap-8 xl:col-span-5">
          {chapters}
          {decks}
        </div>
      </div>
      {dialogs}
    </Frame>
  )
}
