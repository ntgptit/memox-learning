import { EyeIcon, PlusIcon } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { isTemplateGroup, rangeOf, type ExamIssue } from '@/features/exam-authoring'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import type { ExamLink } from '../hooks/use-exam-routes'

import { AuthoringConfirm } from './authoring-confirm'
import { AnswerKeyDialog, InfoDialog } from './authoring-exam-dialogs'
import { GroupDialog, QuestionDialog } from './authoring-group-dialogs'
import { AuthoringGroupPanel, type GroupPreview } from './authoring-group-panel'
import { AuthoringHeader, type AuthoringHeaderProps } from './authoring-header'
import { NoGroup } from './authoring-no-group'
import { AuthoringPreviewPane } from './authoring-preview-pane'
import { BACK_LINK, BackLinkContent, EXAM_BENTO_CARD, EXAM_PAGE_SHELL, ExamLoadError } from './exam-blocks'
import { ExamAuthoringStage } from './exam-authoring-stage'

export type { GroupPreview } from './authoring-group-panel'

export interface AuthoringViewProps extends AuthoringHeaderProps {
  initialGroupId?: string
  issues?: readonly ExamIssue[]
  previews: ReadonlyMap<string, GroupPreview>
  mediaUrls: Readonly<Record<string, string>>
  extraDialogs?: ReactNode
  writesFlow?: boolean
}

export function AuthoringView({ editor, previews, initialGroupId, issues = [], checks, links, mediaUrls, extraDialogs, matchesMedia = false, writesFlow = false }: AuthoringViewProps) {
  const t = useT()
  const panel = useRef<HTMLDivElement>(null)
  const [chosen, setChosen] = useState<string | null>(initialGroupId ?? null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const selected = editor.groups.find((group) => group.id === chosen)?.id ?? editor.groups[0]?.id ?? null
  const hasTemplateGroups = editor.groups.some(isTemplateGroup)
  const affected = new Set(issues.flatMap((issue) => ('position' in issue ? [issue.position] : [])))
  const media = new Set(issues.flatMap((issue) => (issue.code === 'media_not_published' ? [issue.mediaId] : [])))
  const items = editor.groups.map((group) => {
    const missing =
      !group.questions.length ||
      affected.has(group.position) ||
      media.has(group.media?.id ?? '') ||
      group.questions.some((question) => media.has(question.media?.id ?? '') || question.options.some((option) => media.has(option.media?.id ?? '')))
    const status = t(missing ? 'admin.exams.author.group.incomplete' : 'admin.exams.author.group.complete')
    const dot = <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', missing ? 'bg-rail-fill-story' : 'bg-success')} />
    return { value: group.id, label: rangeOf(editor.t, group), status, dot, empty: !group.questions.length }
  })
  const current = items.find((item) => item.value === selected)
  const activePreview = selected === null ? undefined : previews.get(selected)
  return (
    <div className={EXAM_PAGE_SHELL}>
      <AuthoringHeader editor={editor} checks={checks} links={links} matchesMedia={matchesMedia} />
      <div className="mx-auto flex w-full max-w-none min-w-0 flex-col gap-4 px-4 pt-4 pb-10 md:px-6 md:pt-5">
        <div
          className={cn(
            'grid min-w-0 grid-cols-1 gap-4',
            items.length > 0 && 'lg:grid-cols-support-split xl:grid-cols-exam-workbench xl:items-start',
          )}
        >
          <nav
            aria-label={t('admin.exams.author.groups')}
            className={cn(
              'flex min-w-0 flex-row items-center gap-2 rounded-3xl border border-border bg-surface-raised p-3 shadow-card-rest lg:sticky lg:top-16 lg:flex-col lg:items-stretch lg:gap-3',
              items.length === 0 && 'hidden',
            )}
          >
            <div className="hidden items-center justify-between gap-2 border-b border-border pb-2.5 lg:flex">
              <h2 className="type-label text-foreground">{t('admin.exams.author.groups')}</h2>
              <span className="shrink-0 type-meta tabular-nums text-muted-foreground">{items.length}</span>
            </div>
            {items.length === 0 ? null : (
              <>
                <div className="min-w-0 flex-1 lg:hidden">
                  <Select items={items} value={selected} onValueChange={(value: string | null) => setChosen(value)}>
                    <SelectTrigger aria-label={t('admin.exams.author.groups')} className="w-full">
                      <SelectValue>
                        <span className="flex items-center gap-2">
                          {current?.dot}
                          <span className="truncate">{current?.label}</span>
                          <span className="sr-only type-meta">{current?.status}</span>
                        </span>
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {items.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.dot}
                            {item.label}
                            <span className="sr-only type-meta">{item.status}</span>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
                <ul className="-mx-1 grid max-h-144 grid-cols-2 gap-1.5 overflow-y-auto p-1 max-lg:hidden xl:grid-cols-1">
                  {items.map((item) => (
                    <li key={item.value} className={cn(item.empty && 'col-span-full')}>
                      <Button
                        size="tile"
                        variant={item.value === selected ? 'secondary' : 'quiet'}
                        aria-current={item.value === selected ? 'true' : undefined}
                        title={item.status}
                        aria-description={item.status}
                        className="w-full justify-between gap-2 px-3 py-2 text-left whitespace-normal"
                        onClick={() => {
                          setChosen(item.value)
                          if (panel.current && panel.current.getBoundingClientRect().top < 80) panel.current.scrollIntoView()
                        }}
                      >
                        <span className="min-w-0 flex-1 break-words">{item.label}</span>
                        {item.dot}
                      </Button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="flex shrink-0 items-center gap-2 lg:flex-col lg:items-stretch">
              {activePreview !== undefined ? (
                <Button type="button" variant="outline" size="sm" className="xl:hidden" onClick={() => setPreviewOpen(true)}>
                  <EyeIcon data-icon="inline-start" aria-hidden="true" />
                  <span className="max-md:sr-only">{t('admin.exams.author.previewOpen')}</span>
                </Button>
              ) : null}
              {editor.draft && items.length > 0 && !hasTemplateGroups ? (
                <Button variant="outline" size="sm" className="shrink-0" onClick={editor.addGroup}>
                  <PlusIcon data-icon="inline-start" aria-hidden="true" />
                  <span className="max-md:sr-only type-meta">{t('admin.exams.author.group.new')}</span>
                </Button>
              ) : null}
            </div>
          </nav>
          <div ref={panel} className="min-w-0 scroll-mt-20">
            {selected === null ? (
              <NoGroup editor={editor} />
            ) : (
              <AuthoringGroupPanel editor={editor} groupId={selected} preview={activePreview} mediaUrls={mediaUrls} writesFlow={writesFlow} />
            )}
          </div>
          {activePreview !== undefined && current !== undefined ? (
            <aside aria-label={t('admin.exams.author.livePreview')} className="hidden min-w-0 xl:sticky xl:top-16 xl:block xl:max-h-admin-workbench xl:overflow-y-auto">
              <AuthoringPreviewPane preview={activePreview} mediaUrls={mediaUrls} label={current.label} />
            </aside>
          ) : null}
        </div>
      </div>
      <Sheet open={previewOpen && activePreview !== undefined && current !== undefined} onOpenChange={setPreviewOpen}>
        <SheetContent side="right" closeLabel={t('common.close')}>
          <SheetHeader>
            <SheetTitle>{t('admin.exams.author.livePreview')}</SheetTitle>
          </SheetHeader>
          <SheetBody className="overflow-y-auto">
            {current === undefined ? null : <AuthoringPreviewPane preview={activePreview} mediaUrls={mediaUrls} label={current.label} />}
          </SheetBody>
        </SheetContent>
      </Sheet>
      <InfoDialog open={editor.editingInfo} exam={editor.exam} busy={editor.busy} onClose={editor.closeInfo} onSave={editor.submitInfo} />
      <AnswerKeyDialog open={editor.pastingKey} authoring={editor.authoring} busy={editor.busy} onClose={editor.closeKey} onApply={editor.submitAnswerKey} />
      <GroupDialog
        editing={editor.editingGroup === null ? null : { key: editor.editingGroup.id ?? `new-${editor.editingGroup.position ?? 'end'}`, title: editor.editingGroup.title, draft: editor.editingGroup.draft }}
        skill={editor.frame.skill}
        space={editor.mediaSpace}
        busy={editor.busy}
        onClose={editor.closeGroup}
        onSave={editor.submitGroup}
      />
      <QuestionDialog
        editing={editor.editingQuestion === null ? null : { key: `${editor.editingQuestion.id ?? 'new'}-${editor.editingQuestion.number}`, title: editor.editingQuestion.title, draft: editor.editingQuestion.draft, existing: editor.editingQuestion.id !== null, optionKind: editor.editingQuestion.group.optionKind }}
        space={editor.mediaSpace}
        busy={editor.busy}
        onClose={editor.closeQuestion}
        onSave={editor.submitQuestion}
        onSaveAndNext={editor.submitQuestionAndNext}
        onDelete={editor.deleteEditingQuestion}
      />
      <AuthoringConfirm editor={editor} />
      {extraDialogs}
    </div>
  )
}

export function AuthoringStatusView({ status, online, onRetry, back, backLabel }: { status: 'loading' | 'failed' | 'notFound'; online: boolean; onRetry: () => void; back: ExamLink; backLabel: string }) {
  const t = useT()
  return (
    <div className={EXAM_PAGE_SHELL}>
      <ExamAuthoringStage part="band">
        <AppLink {...back} className={cn(BACK_LINK, 'self-start motion-safe:transition-colors')}>
          <BackLinkContent label={backLabel} />
        </AppLink>
      </ExamAuthoringStage>
      <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        {status === 'loading' ? (
          <div aria-busy="true" className={cn(EXAM_BENTO_CARD, 'flex flex-col gap-4')}>
            <p role="status" className="sr-only type-meta">
              {t('common.loading')}
            </p>
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : status === 'failed' ? (
          <ExamLoadError title="admin.content.loadFailed" online={online} onRetry={onRetry} />
        ) : (
          <div className={EXAM_BENTO_CARD}>
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{t('admin.exams.exam.notFound')}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          </div>
        )}
      </div>
    </div>
  )
}
