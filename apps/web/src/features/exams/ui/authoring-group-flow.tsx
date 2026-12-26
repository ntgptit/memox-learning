import { ArrowLeftIcon, LogOutIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { previewStepsOf, questionContentAt, stepName, type FlowMissing, type GroupFlow, type PreviewScope } from '@/features/exam-authoring'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import { AuthoringActions, AuthoringBody, AuthoringDialog } from './authoring-dialog'

import { MediaField } from './authoring-media-field'
import { ExamAnswers, ExamGroupBlock, ExamQuestionHead } from './exam-question'
import { ExamTextEditor } from './exam-text-editor'

export interface GroupFlowDialogProps {
  flow: GroupFlow
  skill: 'listening' | 'reading'
  space: 'system' | 'personal'
  mediaUrls: Readonly<Record<string, string>>
  onExit: () => void
}

function useMissingText() {
  const t = useT()
  return (missing: readonly FlowMissing[]) =>
    missing
      .map((one) => {
        if (one.kind === 'options') return t('admin.exams.flow.missing.options', { list: one.positions.join(', ') })
        if (one.kind === 'optionMedia') return t('admin.exams.flow.missing.optionMedia', { list: one.positions.join(', ') })
        return t(`admin.exams.flow.missing.${one.kind}`)
      })
      .join(', ')
}

function StepFields({ flow, space }: Pick<GroupFlowDialogProps, 'flow' | 'space'>) {
  const t = useT()
  const { group, step, drafts, busy } = flow
  if (step.kind === 'audio') {
    const startValid = drafts.audioStart.trim() === '' || flow.missing.every((one) => one.kind !== 'audioStart')
    return (
      <FieldGroup>
        {drafts.audioMode === 'single' ? (
          <Field data-invalid={startValid ? undefined : ''}>
            <FieldLabel htmlFor="flow-audio-start">{t('admin.exams.flow.field.audioStart')}</FieldLabel>
            <Input id="flow-audio-start" inputMode="numeric" value={drafts.audioStart} onChange={(event) => flow.setAudioStart(event.target.value)} aria-invalid={startValid ? undefined : true} disabled={busy} className="max-w-40" />
            {startValid ? <FieldDescription>{t('admin.exams.flow.field.audioStartHint')}</FieldDescription> : <FieldError>{t('admin.exams.flow.field.audioStartInvalid')}</FieldError>}
          </Field>
        ) : (
          <MediaField id="flow-audio" label={t('admin.exams.flow.field.audioFile')} kind="audio" space={space} value={drafts.groupMedia} onChange={flow.setGroupMedia} disabled={busy} />
        )}
        <Field>
          <FieldLabel htmlFor="flow-transcript">{t('admin.exams.flow.field.transcript')}</FieldLabel>
          <ExamTextEditor id="flow-transcript" value={drafts.transcript} onChange={flow.setTranscript} label={t('admin.exams.flow.field.transcript')} disabled={busy} />
          <FieldDescription>{t('admin.exams.flow.field.transcriptHint')}</FieldDescription>
        </Field>
      </FieldGroup>
    )
  }
  if (step.kind === 'passage') {
    return (
      <FieldGroup>
        {group.template.hasPassage ? (
          <Field>
            <FieldLabel htmlFor="flow-passage">{t('admin.exams.flow.field.passage')}</FieldLabel>
            <ExamTextEditor id="flow-passage" value={drafts.passage} onChange={flow.setPassage} label={t('admin.exams.flow.field.passage')} disabled={busy} />
            <FieldDescription>{t('admin.exams.flow.field.passageHint')}</FieldDescription>
          </Field>
        ) : null}
        {group.template.hasPassageImage ? <MediaField id="flow-passage-image" label={t('admin.exams.flow.field.passageImage')} kind="image" space={space} value={drafts.groupMedia} onChange={flow.setGroupMedia} disabled={busy} /> : null}
      </FieldGroup>
    )
  }
  const index = step.index
  const draft = drafts.questions[index]
  if (draft === undefined) return null
  const pictureQuestion = questionContentAt(group.template, index) === 'image'
  const pictureOptions = group.optionKind !== 'text'
  const textOptions = group.optionKind !== 'image'
  return (
    <FieldGroup>
      {pictureQuestion ? (
        <MediaField id={`flow-q${index}-image`} label={t('admin.exams.flow.field.questionImage')} kind="image" space={space} value={draft.media} onChange={(media) => flow.setQuestion(index, { media })} disabled={busy} />
      ) : group.promptMode === 'hidden' ? null : (
        <Field>
          <FieldLabel htmlFor={`flow-q${index}-prompt`}>{t('admin.exams.flow.field.prompt')}</FieldLabel>
          <ExamTextEditor id={`flow-q${index}-prompt`} value={draft.prompt} onChange={(prompt) => flow.setQuestion(index, { prompt })} label={t('admin.exams.flow.field.prompt')} disabled={busy} />
        </Field>
      )}
      <FieldSet className="min-w-0 gap-3">
        <FieldLegend>{t('admin.exams.flow.field.options')}</FieldLegend>
        {pictureOptions ? <FieldDescription>{t('admin.exams.flow.field.mediaLater')}</FieldDescription> : null}
        <RadioGroup aria-label={t('admin.exams.flow.field.options')} value={draft.correct === null ? '' : String(draft.correct)} onValueChange={(value: string) => flow.setQuestion(index, { correct: Number(value) })} disabled={busy} className="gap-3">
          {draft.options.map((option, at) => (
            <div key={at} className="flex items-start gap-4">
              <span className="flex h-11 shrink-0 items-center">
                <RadioGroupItem value={String(at + 1)} aria-label={t('admin.exams.flow.field.correct', { number: at + 1 })} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {textOptions ? (
                  <Input aria-label={t('admin.exams.flow.field.option', { number: at + 1 })} value={option.body} lang="ko" onChange={(event) => flow.setOption(index, at, { body: event.target.value })} disabled={busy} />
                ) : null}
                {pictureOptions ? (
                  <MediaField id={`flow-q${index}-o${at}`} label={t('admin.exams.flow.field.optionImage', { number: at + 1 })} kind="image" space={space} value={option.media} onChange={(media) => flow.setOption(index, at, { media })} disabled={busy} />
                ) : null}
              </div>
            </div>
          ))}
        </RadioGroup>
      </FieldSet>
      <Field>
        <FieldLabel htmlFor={`flow-q${index}-explanation`}>{t('admin.exams.flow.field.explanation')}</FieldLabel>
        <Textarea id={`flow-q${index}-explanation`} value={draft.explanation} onChange={(event) => flow.setQuestion(index, { explanation: event.target.value })} disabled={busy} />
      </Field>
    </FieldGroup>
  )
}

function StepPreview({ flow, skill, mediaUrls }: Pick<GroupFlowDialogProps, 'flow' | 'skill' | 'mediaUrls'>) {
  const t = useT()
  const steps = previewStepsOf(flow.group, skill, flow.drafts, flow.step, flow.scope)
  const [first] = steps
  return (
    <section aria-labelledby="flow-preview" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="flow-preview" className="type-item text-foreground">
          {t('admin.exams.flow.preview.title')}
        </h3>
        <Label className="gap-3">
          <Switch checked={flow.showKey} onCheckedChange={flow.setShowKey} />
          {t('admin.exams.flow.preview.showKey')}
        </Label>
      </div>
      {flow.step.kind === 'question' ? (
        <ToggleGroup
          aria-label={t('admin.exams.flow.preview.scope')}
          value={[flow.scope]}
          onValueChange={(value: string[]) => value[0] !== undefined && flow.setScope(value[0] as PreviewScope)}
          className="grid w-full grid-cols-2 sm:w-fit"
        >
          <ToggleGroupItem value="one">{t('admin.exams.flow.preview.one')}</ToggleGroupItem>
          <ToggleGroupItem value="upto">{t('admin.exams.flow.preview.upto')}</ToggleGroupItem>
        </ToggleGroup>
      ) : null}
      {first === undefined ? null : (
        <div className="flex flex-col gap-6 rounded-3xl bg-muted px-4 py-5">
          <ExamGroupBlock group={first.group} mediaUrls={mediaUrls} />
          <ol className="flex flex-col gap-6">
            {steps.map((one, at) => {
              const draft = flow.drafts.questions[flow.step.kind === 'question' && flow.scope === 'one' ? flow.step.index : at]
              return (
                <li key={one.question.ref} className="flex flex-col gap-3">
                  <ExamQuestionHead step={one} mediaUrls={mediaUrls} />
                  <ExamAnswers step={one} mediaUrls={mediaUrls} answer={null} locked right={flow.showKey ? (draft?.correct ?? null) : null} />
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </section>
  )
}

export function GroupFlowDialog({ flow, skill, space, mediaUrls, onExit }: GroupFlowDialogProps) {
  const t = useT()
  const missingText = useMissingText()
  const [leaving, setLeaving] = useState(false)
  const [mode, setMode] = useState<'edit' | 'preview'>('edit')
  const { group, steps, at, saved, busy, last } = flow
  const nextStep = steps[at + 1]
  return (
    <>
      <Dialog open onOpenChange={(open) => !open && !busy && setLeaving(true)}>
        <AuthoringDialog
          title={t('admin.exams.flow.title', { label: group.template.label })}
          description={t('admin.exams.flow.stepOf', { at: at + 1, total: steps.length, name: stepName(t, group, flow.step) })}
          closeLabel={t('admin.exams.flow.exit')}
          size="split"
        >
          <AuthoringBody>
            <ToggleGroup aria-label={t('admin.exams.flow.steps')} value={[String(at)]} onValueChange={(value: string[]) => value[0] !== undefined && flow.goTo(Number(value[0]))} className="flex-wrap">
              {steps.map((one, index) => (
                <ToggleGroupItem key={index} value={String(index)} disabled={busy || index > saved + 1}>
                  {stepName(t, group, one)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <ToggleGroup aria-label={t('admin.exams.flow.mode')} value={[mode]} onValueChange={(value: string[]) => value[0] !== undefined && setMode(value[0] as 'edit' | 'preview')} className="grid w-full grid-cols-2 lg:hidden">
              <ToggleGroupItem value="edit">{t('admin.exams.flow.modeEdit')}</ToggleGroupItem>
              <ToggleGroupItem value="preview">{t('admin.exams.flow.modePreview')}</ToggleGroupItem>
            </ToggleGroup>
            <div className="flex min-w-0 flex-col gap-8 lg:flex-row lg:items-start">
              <div className={mode === 'edit' ? '@container min-w-0 lg:flex-1' : '@container min-w-0 max-lg:hidden lg:flex-1'}>
                <StepFields flow={flow} space={space} />
              </div>
              <div className={mode === 'preview' ? '@container min-w-0 lg:flex-1 lg:border-l lg:pl-8' : '@container min-w-0 max-lg:hidden lg:flex-1 lg:border-l lg:pl-8'}>
                <StepPreview flow={flow} skill={skill} mediaUrls={mediaUrls} />
              </div>
            </div>
          </AuthoringBody>
          <AuthoringActions status={flow.missing.length === 0 ? null : (
            <p role="status" className="type-meta text-muted-foreground">
              {t('admin.exams.flow.missing', { list: missingText(flow.missing) })}
            </p>
          )}>
            <Button variant="outline" disabled={busy || at === 0} onClick={() => flow.goTo(at - 1)}>
              <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.exams.flow.back')}
            </Button>
            <Button disabled={busy || flow.missing.length > 0} onClick={() => void flow.next()}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {busy ? t('admin.exams.flow.saving') : last || nextStep === undefined ? t('admin.exams.flow.finish') : t('admin.exams.flow.saveNext', { step: stepName(t, group, nextStep) })}
            </Button>
          </AuthoringActions>
        </AuthoringDialog>
      </Dialog>
      <ConfirmDialog
        icon={<LogOutIcon />}
        open={leaving}
        onOpenChange={setLeaving}
        title={t('admin.exams.flow.exitTitle')}
        description={t('admin.exams.flow.exitBody')}
        confirmLabel={t('admin.exams.flow.exitConfirm')}
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={onExit}
      />
    </>
  )
}
