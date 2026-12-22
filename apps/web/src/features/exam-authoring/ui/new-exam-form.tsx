import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { ReactNode } from 'react'

import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ConfirmDialog,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'
import type { ExamKind } from '@/shared/lib/exam-kind'

export interface NewExamDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  status: 'loading' | 'error' | 'ready'
  levels: readonly { code: string; name: string }[]
  level: string
  onLevelChange: (code: string) => void
  skills: readonly ('listening' | 'reading')[]
  skill: 'listening' | 'reading'
  onSkillChange: (skill: 'listening' | 'reading') => void
  editions: readonly string[]
  edition: string | null
  onEditionChange: (edition: string) => void
  frame: { questions: number; minutes: number; points: number } | null
  title: string
  onTitleChange: (title: string) => void
  kind: ExamKind | null
  onKindChange: (kind: ExamKind) => void
  ready: boolean
  pending: boolean
  error: string | null
  onCreate: () => void
  code?: { value: string; onChange: (code: string) => void; error: string | null }
  onCreateEmpty?: () => void
  audio?: ReactNode
}

const KIND_HINT = { test: 'admin.exams.kind.testHint', practice: 'admin.exams.kind.practiceHint' } as const
const KIND_LABEL = { test: 'admin.exams.kind.test', practice: 'admin.exams.kind.practice' } as const
const SKILL_LABEL = { listening: 'class.newExam.skill.listening', reading: 'class.newExam.skill.reading' } as const

export function NewExamDialog(props: NewExamDialogProps) {
  const t = useT()
  const close = (open: boolean) => !props.pending && props.onOpenChange(open)
  return (
    <ResponsiveOverlay open={props.open} onOpenChange={close}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('class.newExam.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t(props.code === undefined ? 'class.newExam.description' : 'admin.exams.new.description')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          {props.status === 'loading' ? (
            <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-3">
              <Skeleton className="h-13" />
              <Skeleton className="h-11 w-2/3" />
            </div>
          ) : props.status === 'error' ? (
            <Alert variant="destructive">
              <AlertDescription>{t('class.newExam.framesFailed')}</AlertDescription>
            </Alert>
          ) : props.levels.length === 0 ? (
            <p className="type-body text-muted-foreground">{t('admin.exams.author.new.noFrames')}</p>
          ) : (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="new-exam-title">{t('class.newExam.titleLabel')}</FieldLabel>
                <Input id="new-exam-title" value={props.title} onChange={(event) => props.onTitleChange(event.target.value)} disabled={props.pending} autoComplete="off" required />
              </Field>
              {props.code === undefined ? null : (
                <Field data-invalid={props.code.error === null ? undefined : ''}>
                  <FieldLabel htmlFor="new-exam-code">{t('admin.exams.exam.code')}</FieldLabel>
                  <Input
                    id="new-exam-code"
                    value={props.code.value}
                    onChange={(event) => props.code?.onChange(event.target.value)}
                    aria-invalid={props.code.error === null ? undefined : true}
                    disabled={props.pending}
                    autoComplete="off"
                    required
                  />
                  {props.code.error === null ? <FieldDescription className="text-balance">{t('admin.exams.exam.codeHint')}</FieldDescription> : <FieldError>{props.code.error}</FieldError>}
                </Field>
              )}
              <FieldSet className="min-w-0 gap-3">
                <FieldLegend>{t('class.newExam.level')}</FieldLegend>
                <ToggleGroup aria-label={t('class.newExam.level')} value={[props.level]} onValueChange={(value: string[]) => value[0] !== undefined && props.onLevelChange(value[0])} className="flex-wrap">
                  {props.levels.map((level) => (
                    <ToggleGroupItem key={level.code} value={level.code}>
                      {level.name}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </FieldSet>
              <FieldSet className="min-w-0 gap-3">
                <FieldLegend>{t('class.newExam.skill')}</FieldLegend>
                <ToggleGroup aria-label={t('class.newExam.skill')} value={[props.skill]} onValueChange={(value: string[]) => value[0] !== undefined && props.onSkillChange(value[0] as 'listening' | 'reading')}>
                  {props.skills.map((skill) => (
                    <ToggleGroupItem key={skill} value={skill}>
                      {t(SKILL_LABEL[skill])}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                {props.frame === null ? (
                  <FieldDescription>{t('admin.exams.author.new.noFrames')}</FieldDescription>
                ) : (
                  <FieldDescription>{t('class.newExam.frame', props.frame)}</FieldDescription>
                )}
                {props.skill === 'listening' && props.audio === undefined ? <FieldDescription>{t('class.newExam.audioLater')}</FieldDescription> : null}
              </FieldSet>
              {props.editions.length < 2 ? null : (
                <FieldSet className="min-w-0 gap-3">
                  <FieldLegend>{t('class.newExam.edition')}</FieldLegend>
                  <ToggleGroup aria-label={t('class.newExam.edition')} value={props.edition === null ? [] : [props.edition]} onValueChange={(value: string[]) => value[0] !== undefined && props.onEditionChange(value[0])} className="flex-wrap">
                    {props.editions.map((edition) => (
                      <ToggleGroupItem key={edition} value={edition}>
                        {edition}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </FieldSet>
              )}
              {props.skill === 'listening' && props.audio !== undefined ? props.audio : null}
              <FieldSet className="min-w-0 gap-3">
                <FieldLegend>{t('class.newExam.kind')}</FieldLegend>
                <RadioGroup aria-label={t('class.newExam.kind')} value={props.kind ?? ''} onValueChange={(value: string) => props.onKindChange(value as ExamKind)} disabled={props.pending}>
                  {(['test', 'practice'] as const).map((kind) => (
                    <RadioGroupItem key={kind} value={kind} variant="choice">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="type-item">{t(KIND_LABEL[kind])}</span>
                        <span className="type-meta text-muted-foreground">{t(KIND_HINT[kind])}</span>
                      </span>
                    </RadioGroupItem>
                  ))}
                </RadioGroup>
              </FieldSet>
            </FieldGroup>
          )}
          {props.error === null ? null : (
            <Alert variant="destructive">
              <AlertDescription>{props.error}</AlertDescription>
            </Alert>
          )}
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <ResponsiveOverlayClose render={<Button variant="outline" disabled={props.pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
            {props.onCreateEmpty === undefined ? null : (
              <Button variant="outline" onClick={props.onCreateEmpty} disabled={!props.ready || props.pending}>
                {t('admin.exams.newFlow.createEmpty')}
              </Button>
            )}
            <Button onClick={props.onCreate} disabled={!props.ready || props.pending}>
              {props.pending ? <Spinner data-icon="inline-start" /> : null}
              {props.pending ? t('class.newExam.creating') : t(props.onCreateEmpty === undefined ? 'class.newExam.create' : 'admin.exams.newFlow.create')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}

export function NewExamLeaveDialog({ open, onOpenChange, onLeave }: { open: boolean; onOpenChange: (open: boolean) => void; onLeave: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.exams.newFlow.cancelTitle')}
      description={t('admin.exams.newFlow.cancelBody')}
      confirmLabel={t('admin.exams.newFlow.cancelConfirm')}
      cancelLabel={t('common.cancel')}
      destructive
      onConfirm={onLeave}
    />
  )
}
