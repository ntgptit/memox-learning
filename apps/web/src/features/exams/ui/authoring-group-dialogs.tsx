import { Trash2Icon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogFooter } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { GroupDraft, QuestionDraft } from '@/features/exam-authoring'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup } from '@/shared/ui'

import { AuthoringActions, AuthoringBody, AuthoringDialog } from './authoring-dialog'
import { MediaField } from './authoring-media-field'
import { ExamTextEditor } from './exam-text-editor'

export interface GroupDialogProps {
  editing: { key: string; title: string; draft: GroupDraft } | null
  skill: 'listening' | 'reading'
  space: 'system' | 'personal'
  busy: boolean
  onClose: () => void
  onSave: (draft: GroupDraft) => void
}

function GroupForm({ editing, skill, space, busy, onClose, onSave }: GroupDialogProps & { editing: NonNullable<GroupDialogProps['editing']> }) {
  const t = useT()
  const [draft, setDraft] = useState(editing.draft)
  const set = (patch: Partial<GroupDraft>) => setDraft((current) => ({ ...current, ...patch }))
  return (
    <>
      <AuthoringBody>
        <FieldGroup className="gap-6">
          <Field>
            <FieldLabel htmlFor={`${editing.key}-instruction`}>{t('admin.exams.author.group.instruction')}</FieldLabel>
            <ExamTextEditor id={`${editing.key}-instruction`} value={draft.instruction} onChange={(instruction) => set({ instruction })} label={t('admin.exams.author.group.instruction')} disabled={busy} />
            <FieldDescription>{t('admin.exams.author.group.instructionHint')}</FieldDescription>
          </Field>
          {skill === 'reading' ? (
            <Field>
              <FieldLabel htmlFor={`${editing.key}-body`}>{t('admin.exams.author.group.body')}</FieldLabel>
              <ExamTextEditor id={`${editing.key}-body`} value={draft.body} onChange={(body) => set({ body })} label={t('admin.exams.author.group.body')} disabled={busy} />
              <FieldDescription>{t('admin.exams.author.group.bodyHint')}</FieldDescription>
            </Field>
          ) : (
            <Field>
              <FieldLabel htmlFor={`${editing.key}-transcript`}>{t('admin.exams.author.group.transcript')}</FieldLabel>
              <ExamTextEditor id={`${editing.key}-transcript`} value={draft.transcript} onChange={(transcript) => set({ transcript })} label={t('admin.exams.author.group.transcript')} disabled={busy} />
              <FieldDescription>{t('admin.exams.author.group.transcriptHint')}</FieldDescription>
            </Field>
          )}
          <MediaField
            id={`${editing.key}-media`}
            label={t(skill === 'listening' ? 'admin.exams.author.group.audio' : 'admin.exams.author.group.bodyImage')}
            kind={skill === 'listening' ? 'audio' : 'image'}
            space={space}
            value={draft.media}
            onChange={(media) => set({ media })}
            disabled={busy}
          />
          <FieldSet className="min-w-0">
            <FieldLegend>{t('admin.exams.author.group.columns')}</FieldLegend>
            <ToggleGroup
              aria-label={t('admin.exams.author.group.columns')}
              value={[String(draft.optionColumns)]}
              onValueChange={(value: string[]) => value[0] !== undefined && set({ optionColumns: Number(value[0]) as GroupDraft['optionColumns'] })}
              className="grid w-full max-w-56 grid-cols-3"
            >
              {['1', '2', '4'].map((columns) => (
                <ToggleGroupItem key={columns} value={columns}>
                  {columns}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </FieldSet>
        </FieldGroup>
      </AuthoringBody>
      <AuthoringActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
        <Button onClick={() => onSave(draft)} disabled={busy}>
          {busy ? <Spinner data-icon="inline-start" /> : null}
          {t('admin.exams.exam.save')}
        </Button>
      </AuthoringActions>
    </>
  )
}

export function GroupDialog(props: GroupDialogProps) {
  const t = useT()
  return (
    <Dialog open={props.editing !== null} onOpenChange={(open) => !open && !props.busy && props.onClose()}>
      <AuthoringDialog title={props.editing?.title ?? ''} description={t('admin.exams.author.group.dialogHint')}>
        {props.editing === null ? null : <GroupForm key={props.editing.key} {...props} editing={props.editing} />}
      </AuthoringDialog>
    </Dialog>
  )
}

export interface QuestionDialogProps {
  editing: { key: string; title: string; draft: QuestionDraft; existing: boolean; optionKind: GroupDraft['optionKind'] } | null
  space: 'system' | 'personal'
  busy: boolean
  onClose: () => void
  onSave: (draft: QuestionDraft) => void
  onSaveAndNext: (draft: QuestionDraft) => void
  onDelete: () => void
}

function QuestionForm({ editing, space, busy, onSave, onSaveAndNext, onDelete }: QuestionDialogProps & { editing: NonNullable<QuestionDialogProps['editing']> }) {
  const t = useT()
  const [draft, setDraft] = useState(editing.draft)
  const [pending, setPending] = useState(0)
  const [points, setPoints] = useState(String(editing.draft.points))
  const set = (patch: Partial<QuestionDraft>) => setDraft((current) => ({ ...current, ...patch }))
  const setOption = (index: number, patch: Partial<QuestionDraft['options'][number]>) =>
    setDraft((current) => ({ ...current, options: current.options.map((option, at) => at === index ? { ...option, ...patch } : option) }))
  const pointsValid = /^[1-9]\d*$/.test(points.trim())
  const out = (): QuestionDraft => ({ ...draft, points: Number(points) })
  const key = editing.key
  return (
    <>
      <AuthoringBody split>
        <FieldGroup className="min-w-0 gap-6 lg:col-span-2">
          <Field className="grow">
            <ExamTextEditor inlineLabel id={`${key}-prompt`} value={draft.prompt} onChange={(prompt) => set({ prompt })} label={t('admin.exams.author.question.prompt')} disabled={busy} />
          </Field>
          <div className="flex min-w-0 items-start gap-4">
            <div className="min-w-0 flex-1">
              <MediaField dropTarget="question" onPending={setPending} id={`${key}-media`} label={t('admin.exams.author.question.image')} kind="image" space={space} value={draft.media} onChange={(media) => set({ media })} disabled={busy} />
            </div>
            <div className="w-20 shrink-0 sm:w-24">
              <Field data-invalid={pointsValid ? undefined : ''}>
                <FieldLabel htmlFor={`${key}-points`}>{t('admin.exams.author.question.points')}</FieldLabel>
                <Input id={`${key}-points`} inputMode="numeric" title={t('admin.exams.author.question.pointsHint')} value={points} onChange={(event) => setPoints(event.target.value)} aria-invalid={!pointsValid || undefined} aria-describedby={pointsValid ? undefined : `${key}-error`} disabled={busy} />
              </Field>
            </div>
          </div>
          {!pointsValid && <FieldError id={`${key}-error`}>{t('admin.exams.author.question.pointsInvalid')}</FieldError>}
        </FieldGroup>
        {draft.type === 'mcq' ? (
          <FieldSet className="min-w-0 lg:col-span-2">
            <FieldLegend variant="label" className="w-full">
              <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 min-h-9">
                {t('admin.exams.author.question.options')}
                <span className="text-muted-foreground">{t('admin.exams.author.question.optionsHint')}</span>
              </span>
            </FieldLegend>
            <RadioGroup aria-label={t('admin.exams.author.question.options')} value={draft.correct === null ? '' : String(draft.correct)} onValueChange={(value: string) => set({ correct: Number(value) })} disabled={busy} className={editing.optionKind === 'text' ? 'gap-3' : 'gap-4 sm:grid-cols-2'}>
              {draft.options.map((option, index) => (
                <div key={index} className="flex min-w-0 items-center gap-4">
                  <RadioGroupItem value={String(index + 1)} aria-label={t('admin.exams.author.question.markCorrect', { index: index + 1 })} />
                  <div data-correct-option={draft.correct === index + 1 ? '' : undefined} className="flex min-w-0 flex-1 flex-col gap-2 rounded-2xl">
                    {editing.optionKind !== 'image' && (
                      <Input
                        placeholder={t('admin.exams.author.question.optionText', { index: index + 1 })}
                        aria-label={t('admin.exams.author.question.optionText', { index: index + 1 })}
                        value={option.body}
                        lang="ko"
                        onChange={(event) => setOption(index, { body: event.target.value })}
                        disabled={busy}
                      />
                    )}
                    {editing.optionKind !== 'text' && (
                      <MediaField
                        dropTarget="option"
                        compact={editing.optionKind === 'image_text'}
                        onPending={setPending}
                        id={`${key}-option-${index + 1}`}
                        label={t('admin.exams.author.question.optionImage', { index: index + 1 })}
                        kind="image"
                        space={space}
                        value={option.media}
                        onChange={(media) => setOption(index, { media })}
                        disabled={busy}
                      />
                    )}
                  </div>
                </div>
              ))}
            </RadioGroup>
          </FieldSet>
        ) : (
          <Field className="min-w-0 lg:col-span-2">
            <FieldLabel htmlFor={`${key}-accepted`}>{t('admin.exams.author.question.accepted')}</FieldLabel>
            <Textarea
              id={`${key}-accepted`}
              className="grow"
              value={draft.accepted.join('\n')}
              lang="ko"
              onChange={(event) => set({ accepted: event.target.value.split('\n') })}
              onBlur={() => set({ accepted: draft.accepted.map((answer) => answer.trim()).filter((answer) => answer !== '') })}
              disabled={busy}
            />
            <FieldDescription>{t('admin.exams.author.question.acceptedHint')}</FieldDescription>
          </Field>
        )}
        <Field className="min-w-0 lg:col-span-4">
          <FieldLabel htmlFor={`${key}-explanation`}>{t('admin.exams.author.question.explanation')}</FieldLabel>
          <Textarea id={`${key}-explanation`} value={draft.explanation} onChange={(event) => set({ explanation: event.target.value })} disabled={busy} />
        </Field>
      </AuthoringBody>
      <DialogFooter className="shrink-0 border-t px-4 py-3 sm:px-6 sm:py-4 lg:px-8 lg:py-5">
        <ActionGroup className="@container gap-2 max-sm:justify-between sm:flex-1">
          {editing.existing ? (
            <Button variant="destructive" onClick={onDelete} disabled={busy} className="mr-auto @max-2xs:w-11" title={t('admin.exams.author.question.delete')}>
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
              <span className="@max-2xs:sr-only">{t('admin.exams.author.question.delete')}</span>
            </Button>
          ) : null}
          <DialogClose render={<Button variant="outline" className="ml-auto" disabled={busy} />}>{t('common.cancel')}</DialogClose>
        </ActionGroup>
        <ActionGroup className="gap-2 sm:w-auto sm:justify-end">
          <Button variant="outline" className="max-sm:grow" onClick={() => onSaveAndNext(out())} disabled={busy || pending > 0 || !pointsValid}>
            {t('admin.exams.author.question.saveAndNext')}
          </Button>
          <Button className="sm:min-w-28" onClick={() => onSave(out())} disabled={busy || pending > 0 || !pointsValid}>
            {busy ? <Spinner data-icon="inline-start" /> : null}
            {t('admin.exams.exam.save')}
          </Button>
        </ActionGroup>
      </DialogFooter>
    </>
  )
}

export function QuestionDialog(props: QuestionDialogProps) {
  const t = useT()
  return (
    <Dialog open={props.editing !== null} onOpenChange={(open) => !open && !props.busy && props.onClose()}>
      <AuthoringDialog title={props.editing?.title ?? ''} description={t('admin.exams.author.question.dialogHint')} size="split">
        {props.editing === null ? null : <QuestionForm key={props.editing.key} {...props} editing={props.editing} />}
      </AuthoringDialog>
    </Dialog>
  )
}
