import { BookOpenIcon, ChartColumnIcon, CheckIcon, ChevronDownIcon, CircleAlertIcon, EllipsisIcon, EyeIcon, EyeOffIcon, ImagesIcon, ListChecksIcon, PencilIcon, PlayIcon, SendIcon, Trash2Icon } from 'lucide-react'

import { Button, buttonVariants } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'
import type { ExamEditor } from '@/features/exam-authoring'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, SectionSurface } from '@/shared/ui'

import type { ExamLink } from '../hooks/use-exam-routes'

import { BACK_LINK, BackLinkContent } from './exam-blocks'
import { ExamAuthoringStage } from './exam-authoring-stage'
import type { CheckLine } from './use-check-lines'

export interface AuthoringHeaderProps {
  editor: ExamEditor
  checks: readonly CheckLine[]
  links: { back: ExamLink; review: ExamLink; trials: ExamLink; report: ExamLink | null }
  matchesMedia?: boolean
}

export function AuthoringHeader({ editor, checks, links, matchesMedia }: AuthoringHeaderProps) {
  const t = useT()
  const system = !editor.ownSpace
  const publishes = editor.ownSpace || editor.permits.publish
  const unpublishes = system && editor.permits.publish && editor.live !== undefined
  const deletable = editor.draft && (editor.ownSpace || (editor.permits.delete && editor.live === undefined))
  const skillName = t(editor.frame.skill === 'listening' ? 'exam.skill.listening' : 'exam.skill.reading')
  const authoredCount = editor.groups.reduce((sum, group) => sum + group.questions.length, 0)
  const targetTotal = editor.frame.questionCount
  const progressTotal = Math.max(targetTotal, authoredCount)
  const progressPercent = progressTotal <= 0 ? 0 : Math.min(100, Math.round((authoredCount * 100) / progressTotal))
  const questionFill = t('exam.authoring.questionFill', { count: authoredCount, total: targetTotal })

  const readinessTray = (
    <SectionSurface surface="tray" density="compact" className="flex flex-col gap-3 p-4 md:p-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <span aria-label={t('exam.authoring.progressLabel')} className="text-pretty type-label text-foreground">
            {glueLastWord(t('exam.authoring.progressLabel'))}
          </span>
          <span className="shrink-0 type-meta tabular-nums text-muted-foreground">{questionFill}</span>
        </div>
        <Progress size="sm" value={progressPercent} aria-label={t('exam.authoring.progressLabel')} />
      </div>
      <div className="flex min-w-0 flex-col items-start border-t border-border pt-3">
        {checks.length > 1 ? (
          <Collapsible className="w-full">
            <CollapsibleTrigger render={<Button variant="secondary" size="sm" data-authoring-warning="" className="group" />}>
              <CircleAlertIcon aria-hidden="true" data-icon="inline-start" />
              {t('exam.authoring.checks')} ({checks.length})
              <ChevronDownIcon aria-hidden="true" data-icon="inline-end" className="motion-safe:transition-transform group-data-open:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="grid gap-3 pt-3 type-meta lg:grid-cols-2">
                {checks.map((line) => (
                  <li key={line.key} className="flex items-start gap-2 text-foreground">
                    <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-pillar-award-foreground" />
                    <span>{line.text}</span>
                  </li>
                ))}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <p className="flex items-center gap-2 type-meta text-foreground data-blocked:text-pillar-award-foreground" data-blocked={checks.length ? '' : undefined}>
            {checks.length ? <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-pillar-award-foreground" /> : <CheckIcon aria-hidden="true" className="size-4 shrink-0 text-success" />}
            {checks[0]?.text ?? t('exam.authoring.ready')}
          </p>
        )}
      </div>
    </SectionSurface>
  )

  return (
    <ExamAuthoringStage part="band" tray={readinessTray}>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <AppLink {...links.back} className={cn(BACK_LINK, 'shrink-0 motion-safe:transition-colors')}>
          <BackLinkContent label={t(editor.ownSpace ? 'nav.myExams' : 'admin.exams.title')} />
        </AppLink>
        <ActionGroup className="ml-auto w-fit shrink-0 gap-2">
          <AppLink {...links.review} title={t('admin.exams.builder.review')} className={buttonVariants({ variant: 'outline', size: 'sm', className: 'max-lg:w-11' })}>
            <EyeIcon data-icon="inline-start" aria-hidden="true" />
            <span className="max-lg:sr-only type-meta">{t('admin.exams.builder.review')}</span>
          </AppLink>
          <AppLink {...links.trials} title={t('exam.trial.heading')} className={buttonVariants({ variant: 'outline', size: 'sm', className: 'max-lg:w-11' })}>
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            <span className="max-lg:sr-only type-meta">{t('exam.trial.heading')}</span>
          </AppLink>
          {links.report === null ? null : (
            <AppLink {...links.report} title={t('admin.exams.report.open')} className={buttonVariants({ variant: 'outline', size: 'sm', className: 'max-lg:w-11' })}>
              <ChartColumnIcon data-icon="inline-start" aria-hidden="true" />
              <span className="max-lg:sr-only type-meta">{t('admin.exams.report.open')}</span>
            </AppLink>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="quiet" size="icon" aria-label={t('exam.menu.title')} />}>
              <EllipsisIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-56">
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={editor.openInfo} disabled={!editor.draft}>
                  <PencilIcon aria-hidden="true" />
                  {t('admin.exams.exam.titleLabel')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={editor.openKey} disabled={!editor.draft}>
                  <ListChecksIcon aria-hidden="true" />
                  {t('admin.exams.answerKey.open')}
                </DropdownMenuItem>
                {matchesMedia && editor.hasMediaToMatch ? (
                  <DropdownMenuItem onClick={editor.openMatching}>
                    <ImagesIcon aria-hidden="true" />
                    {t('admin.exams.media.open')}
                  </DropdownMenuItem>
                ) : null}
                {system && editor.linksVocabulary ? (
                  <DropdownMenuItem onClick={editor.openLinking}>
                    <BookOpenIcon aria-hidden="true" />
                    {t('admin.exams.vocabulary.open')}
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuGroup>
              {unpublishes || deletable ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    {unpublishes ? (
                      <DropdownMenuItem variant="destructive" onClick={editor.askUnpublish}>
                        <EyeOffIcon aria-hidden="true" />
                        {t('admin.exams.builder.unpublish')}
                      </DropdownMenuItem>
                    ) : null}
                    {deletable ? (
                      <DropdownMenuItem variant="destructive" onClick={editor.askDelete}>
                        <Trash2Icon aria-hidden="true" />
                        {t('admin.exams.builder.delete')}
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuGroup>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </ActionGroup>
      </div>
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
        <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-2">
          <h1 data-part="h1" data-free-name="" aria-label={editor.exam.title} className="type-title text-balance wrap-anywhere text-foreground">
            {glueLastWord(editor.exam.title)}
          </h1>
          <div className="flex flex-wrap items-center gap-2 type-meta text-muted-foreground">
            <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 type-meta text-foreground">
              {t(editor.draft ? 'admin.exams.exam.draft' : 'class.exams.statusPublished')}
            </span>
            <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 type-meta tabular-nums text-foreground">
              {questionFill}
            </span>
            {editor.exam.kind === 'practice' ? <span>{t('admin.exams.kind.practice')}</span> : null}
            <span>{editor.frame.formatName}{'\u00A0· '}{skillName}</span>
          </div>
        </div>
        {editor.draft && !publishes ? (
          <p className="type-meta text-muted-foreground">{checks.length > 0 ? t('admin.exams.builder.waitingBody') : t('admin.exams.builder.waiting')}</p>
        ) : editor.draft ? (
          <Button variant={checks.length > 0 || editor.groups.length === 0 ? 'outline' : 'default'} className="shrink-0 max-md:w-full" disabled={checks.length > 0 || editor.busy} onClick={editor.askPublish}>
            <SendIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.exams.builder.publish', { version: editor.next })}
          </Button>
        ) : (
          <Button className="shrink-0 max-md:w-full" disabled={editor.busy} onClick={editor.doReopen}>
            <PencilIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.exams.builder.reopen')}
          </Button>
        )}
      </div>
    </ExamAuthoringStage>
  )
}
