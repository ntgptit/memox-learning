import { ArrowDownIcon, ArrowUpIcon, BookOpenIcon, CircleAlertIcon, EllipsisIcon, HeadphonesIcon, PencilIcon, PlusIcon, Settings2Icon, SquarePenIcon, Trash2Icon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { isTemplateGroup, rangeOf, type AuthoringGroup, type ExamEditor } from '@/features/exam-authoring'
import { useT } from '@/shared/hooks/use-t'
import { SectionSurface } from '@/shared/ui'

import type { ExamGroup } from '../domain/exam-model'
import type { ReviewAnswer } from '../screens/authoring-review-model'

import { ExamAnswers, ExamGroupBlock, ExamQuestionHead } from './exam-question'

export type GroupPreview = { group: ExamGroup; answers: ReadonlyMap<string, ReviewAnswer> }

function SharedMaterial({ editor, group, mediaUrls }: { editor: ExamEditor; group: AuthoringGroup; mediaUrls: Readonly<Record<string, string>> }) {
  const t = useT()
  const listening = editor.frame.skill === 'listening'
  const mode = listening && !editor.ownSpace && (!editor.draft || editor.hasMediaToMatch) ? editor.exam.audioMode : null
  const match = mode === 'single' || mode === 'per_question'
  const media = mode === 'single' ? editor.exam.audioMedia : mode === 'per_question' ? null : group.media
  const filled = !!media || group.body.trim() !== ''
  const url = media?.kind === 'audio' ? mediaUrls[media.id] : undefined
  const src = url && mode === 'single' && group.audioStartMs !== null ? `${url}#t=${group.audioStartMs / 1000}` : url
  if (!filled && !match && !editor.draft) return null
  if (!filled && !listening && group.template && !group.template.hasPassage && !group.template.hasPassageImage) return null
  const title = !listening ? t('admin.exams.author.group.body') : mode === 'single' ? t('admin.exams.author.group.examAudio') : mode === 'per_question' ? t('admin.exams.author.group.questionAudio') : t('admin.exams.author.group.audio')
  const action = match ? t('admin.exams.media.open') : listening ? t(filled ? 'admin.exams.author.group.editAudio' : 'admin.exams.author.group.addAudio') : t(filled ? 'admin.exams.author.group.editPassage' : 'admin.exams.author.group.addPassage')
  const Icon = listening ? HeadphonesIcon : BookOpenIcon
  const ActionIcon = filled || match ? PencilIcon : PlusIcon
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-2xl bg-surface-tint p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 type-label text-foreground">
          <Icon className="size-5 shrink-0 text-pillar-exam-foreground" aria-hidden="true" />
          {title}
        </h3>
        {editor.draft && (group.template === undefined || group.template === null || group.questions.length < group.template.questionCount) ? (
          <Button variant="outline" size="sm" disabled={editor.busy} onClick={() => (match ? editor.openMatching() : editor.onEditGroup(group))}>
            <ActionIcon data-icon="inline-start" aria-hidden="true" />
            {action}
          </Button>
        ) : null}
      </div>
      {media ? <span className="type-meta break-all text-muted-foreground">{media.name}</span> : null}
      {src ? <audio key={group.id} controls preload="none" aria-label={title} src={src} className="w-full" /> : null}
    </div>
  )
}

export interface AuthoringGroupPanelProps {
  editor: ExamEditor
  groupId: string
  preview: GroupPreview | undefined
  mediaUrls: Readonly<Record<string, string>>
  writesFlow: boolean
}

export function AuthoringGroupPanel({ editor, groupId, preview, mediaUrls, writesFlow }: AuthoringGroupPanelProps) {
  const t = useT()
  const group = editor.groups.find((candidate) => candidate.id === groupId)
  if (group === undefined || preview === undefined) return null
  return (
    <SectionSurface
      as="section"
      slot="workbench-main-surface"
      radius="lg"
      density="compact"
      id={`exam-group-${group.position}`}
      tabIndex={-1}
      aria-labelledby={`group-${group.id}`}
      className="flex scroll-mt-20 flex-col gap-5 p-4 outline-none md:p-5"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
        <h2 id={`group-${group.id}`} className="type-heading text-foreground">
          {rangeOf(editor.t, group)}
        </h2>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label={t('admin.exams.author.group.actionsOf', { group: rangeOf(editor.t, group) })} disabled={!editor.draft} />}>
            <EllipsisIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-56">
            <DropdownMenuGroup>
              {writesFlow && isTemplateGroup(group) ? (
                <DropdownMenuItem onClick={() => editor.openFlow(group)}>
                  <SquarePenIcon aria-hidden="true" />
                  {t('admin.exams.flow.row.edit')}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onClick={() => editor.onEditGroup(group)}>
                <Settings2Icon aria-hidden="true" />
                {t(writesFlow && isTemplateGroup(group) ? 'admin.exams.flow.row.editInfo' : 'admin.exams.author.group.edit')}
              </DropdownMenuItem>
              {isTemplateGroup(group) ? null : (
                <>
                  <DropdownMenuItem onClick={() => editor.onMoveGroup(group, -1)} disabled={group.position === 1}>
                    <ArrowUpIcon aria-hidden="true" />
                    {t('admin.exams.author.group.up')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => editor.onMoveGroup(group, 1)} disabled={group.position === editor.groups.length}>
                    <ArrowDownIcon aria-hidden="true" />
                    {t('admin.exams.author.group.down')}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuGroup>
            {isTemplateGroup(group) ? null : (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem variant="destructive" onClick={() => editor.askDeleteGroup(group)}>
                    <Trash2Icon aria-hidden="true" />
                    {t('admin.exams.author.group.delete')}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ExamGroupBlock group={preview.group} mediaUrls={mediaUrls} sharedHeader={<SharedMaterial editor={editor} group={group} mediaUrls={mediaUrls} />} />
      {group.transcript === '' ? null : (
        <div className="flex flex-col gap-1.5">
          <h3 className="type-item text-foreground">{t('admin.exams.author.group.transcript')}</h3>
          <p lang="ko" className="rounded-2xl bg-surface-tint px-4 py-3 type-body break-keep whitespace-pre-line text-foreground">
            {group.transcript}
          </p>
        </div>
      )}
      <ol className="flex flex-col divide-y divide-border">
        {preview.group.questions.map((question, index) => {
          const written = group.questions[index]
          const answer = preview.answers.get(question.ref)
          return (
            <li key={question.ref} className="flex flex-col gap-3 rounded-2xl py-5 motion-safe:transition-colors first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 pt-2">
                  <ExamQuestionHead step={{ group: preview.group, question }} mediaUrls={mediaUrls} />
                </div>
                {written === undefined || !editor.draft ? null : (
                  <Button variant="ghost" size="sm" onClick={() => editor.onEditQuestion(group, written)}>
                    <PencilIcon data-icon="inline-start" aria-hidden="true" />
                    {t('admin.exams.author.question.edit', { number: written.number })}
                  </Button>
                )}
              </div>
              {question.type === 'mcq' && (answer === undefined || answer.right === null) && question.options.every((option) => !option.body && option.media === null) ? (
                <p className="flex items-center gap-2 type-meta text-pillar-award-foreground">
                  <CircleAlertIcon className="size-4 shrink-0" aria-hidden="true" />
                  {t('admin.exams.author.question.blankOptions')}
                </p>
              ) : (
                <ExamAnswers step={{ group: preview.group, question }} mediaUrls={mediaUrls} answer={null} locked right={answer?.right ?? null} />
              )}
            </li>
          )
        })}
      </ol>
      {editor.draft && (group.template === undefined || group.template === null || group.questions.length < group.template.questionCount) ? (
        <Button variant="outline" className="self-start" onClick={() => editor.addQuestion(group)}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.exams.author.question.add')}
        </Button>
      ) : null}
    </SectionSurface>
  )
}
