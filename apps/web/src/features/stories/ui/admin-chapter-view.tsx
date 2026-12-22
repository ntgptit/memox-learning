import { ArrowLeftIcon, DownloadIcon, EllipsisIcon, RotateCcwIcon, UploadIcon, WifiOffIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, AdminPageShell, AppLink, SectionSurface } from '@/shared/ui'

import type { EditorChapter } from '../data/story-editor-rpc'
import type { ChapterEditMode } from '../domain/chapter-text'
import { allowedStatuses, type StoryStatus } from '../domain/story-editing'
import type { EditorLanguage } from '../domain/story-languages'

import { StoryStatusBadge } from './story-status-badge'

const TO_STATUS = { draft: 'admin.stories.chapter.to.draft', published: 'admin.stories.chapter.to.published', hidden: 'admin.stories.chapter.to.hidden' } as const
const WIDE_EDITOR_QUERY = '(width >= 80rem)'

export interface AdminChapterViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  storyId: string
  chapter: EditorChapter | null
  dirty: boolean
  blocked: boolean
  busy: boolean
  chapterProblems: readonly string[]
  translated: string | null
  language: { languages: readonly EditorLanguage[]; value: number | null; onChange: (id: number) => void } | null
  mode: { value: ChapterEditMode; blocksLocked: boolean; onChange: (mode: ChapterEditMode) => void } | null
  manageLocked: boolean
  onRetry: () => void
  onSave: () => void
  onStatus: (status: StoryStatus) => void
  onExport: () => void
  onImport: () => void
  editor: ReactNode
  preview: ReactNode
  dialogs: ReactNode
}

function Frame({ storyId, children }: { storyId: string; children: ReactNode }) {
  const t = useT()
  return (
    <AdminPageShell measure="wide" kind="detail" density="compact">
      <AppLink to="/admin/stories/$storyId" params={{ storyId }} className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}>
        <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.stories.chapter.backToStory')}
      </AppLink>
      {children}
    </AdminPageShell>
  )
}

function ChapterLanguagePicker({ languages, value, onChange }: NonNullable<AdminChapterViewProps['language']>) {
  const t = useT()
  const id = useId()
  const items = languages.map((language) => ({ value: String(language.id), label: language.name }))
  return (
    <Field className="min-w-0 max-w-80">
      <FieldLabel htmlFor={id}>{t('admin.stories.chapter.translationLanguage')}</FieldLabel>
      <Select items={items} value={value === null ? null : String(value)} onValueChange={(next: string | null) => next !== null && onChange(Number(next))}>
        <SelectTrigger id={id} size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  )
}

function ChapterModeSwitch({ value, blocksLocked, onChange }: NonNullable<AdminChapterViewProps['mode']>) {
  const t = useT()
  return (
    <ToggleGroup
      aria-label={t('admin.stories.chapter.wholeText.mode')}
      value={[value]}
      className="grid w-full grid-cols-2 sm:w-fit"
      onValueChange={(next: string[]) => {
        if (next[0] === 'text' || next[0] === 'blocks') onChange(next[0])
      }}
    >
      <ToggleGroupItem value="text">{t('admin.stories.chapter.wholeText.modeText')}</ToggleGroupItem>
      <ToggleGroupItem value="blocks" disabled={blocksLocked}>
        {t('admin.stories.chapter.wholeText.modeBlocks')}
      </ToggleGroupItem>
    </ToggleGroup>
  )
}

export function AdminChapterView(props: AdminChapterViewProps) {
  const t = useT()
  const wide = useMediaQuery(WIDE_EDITOR_QUERY)
  const { status, storyId, chapter, busy } = props
  const inText = props.mode?.value === 'text'
  if (status !== 'ready' || chapter === null) {
    return (
      <Frame storyId={storyId}>
        {status === 'loading' ? (
          <div role="status" aria-label={t('common.loading')} className="flex max-w-180 flex-col gap-4">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-96" />
          </div>
        ) : (
          <Alert variant={status === 'offline' ? 'default' : 'destructive'} className="max-w-180">
            {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
            <AlertTitle>{t('admin.stories.loadFailed')}</AlertTitle>
            {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
            <AlertAction>
              <Button variant="outline" size="sm" onClick={props.onRetry}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {t('common.retry')}
              </Button>
            </AlertAction>
          </Alert>
        )}
      </Frame>
    )
  }
  const writeColumn = (
    <div className="flex max-w-180 min-w-0 flex-col gap-6">
      {props.mode === null ? null : <ChapterModeSwitch {...props.mode} />}
      {inText || props.language === null || props.language.languages.length < 2 ? null : <ChapterLanguagePicker {...props.language} />}
      {inText ? null : (
        <ActionGroup className="gap-2">
          <Button variant="outline" size="sm" onClick={props.onExport}>
            <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.stories.sheet.export')}
          </Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={props.onImport}>
            <UploadIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.stories.sheet.import')}
          </Button>
        </ActionGroup>
      )}
      {props.translated === null ? null : <p className="text-pretty type-meta text-muted-foreground">{props.translated}</p>}
      {props.editor}
    </div>
  )
  return (
    <Frame storyId={storyId}>
      <header
        data-part="ph"
        className="flex flex-col items-start gap-3 border-b border-border pb-4 lg:flex-row lg:items-end lg:justify-between lg:gap-6"
      >
        <div className="flex min-w-0 flex-col gap-2">
          <h1 data-free-name="" className="text-balance break-words type-title text-foreground md:max-lg:type-heading">{chapter.title}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <StoryStatusBadge status={chapter.status} />
            <p className="type-meta text-muted-foreground tabular-nums">{t('admin.stories.chapter.meta', { position: chapter.position, words: chapter.wordCount })}</p>
          </div>
        </div>
        <ActionGroup className="gap-2 lg:w-auto">
          <Button disabled={!props.dirty || props.blocked || busy} onClick={props.onSave}>
            {busy ? <Spinner data-icon="inline-start" /> : null}
            {t('admin.stories.save')}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" disabled={busy || props.blocked || props.manageLocked} />}>
              <EllipsisIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.stories.chapter.manage')}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                {allowedStatuses(chapter.status, chapter.firstPublishedAt !== null).map((next) => (
                  <DropdownMenuItem key={next} onClick={() => props.onStatus(next)}>
                    {t(TO_STATUS[next])}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </ActionGroup>
      </header>
      {props.chapterProblems.map((problem) => (
        <Alert key={problem} variant="destructive" className="max-w-180">
          <AlertTitle>{problem}</AlertTitle>
        </Alert>
      ))}
      {wide ? (
        <div className="grid min-w-0 grid-cols-12 items-start gap-6">
          <div className="@container col-span-7 min-w-0">{writeColumn}</div>
          <SectionSurface
            as="aside"
            aria-label={t('admin.stories.chapter.preview')}
            className="sticky top-16 @container col-span-5 flex max-h-admin-workbench min-w-0 flex-col gap-3 overflow-y-auto p-5"
          >
            <h2 className="border-b border-border pb-2.5 type-label text-foreground">{t('admin.stories.chapter.preview')}</h2>
            <div className="min-w-0 pl-10">{props.preview}</div>
          </SectionSurface>
        </div>
      ) : (
        <Tabs defaultValue="write" className="min-w-0 gap-6">
          <TabsList variant="line" aria-label={t('admin.stories.chapter.mode')} className="max-w-full flex-wrap">
            <TabsTrigger value="write">{t('admin.stories.chapter.write')}</TabsTrigger>
            <TabsTrigger value="preview">{t('admin.stories.chapter.preview')}</TabsTrigger>
          </TabsList>
          <TabsContent value="write" className="@container min-w-0">
            {writeColumn}
          </TabsContent>
          <TabsContent value="preview" className="@container min-w-0">
            <SectionSurface className="max-w-180 p-4 md:p-6">{props.preview}</SectionSurface>
          </TabsContent>
        </Tabs>
      )}
      {props.dialogs}
    </Frame>
  )
}
