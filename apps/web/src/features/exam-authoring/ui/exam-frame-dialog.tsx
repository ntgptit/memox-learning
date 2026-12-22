import { PlusIcon, XIcon } from 'lucide-react'
import { useId, useRef, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup } from '@/shared/ui'

import { FRAME_COUNT_MAX, FRAME_EDITION_MAX, FRAME_FIRST_MAX, FRAME_LEVEL_MAX, FRAME_MINUTES_MAX, FRAME_NOTE_MAX, FRAME_SCORE_MAX, type ExamFrameDraft, type ExamFrameProblem, type FrameSkill } from '../domain/exam-frame'

export interface ExamFrameDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft: ExamFrameDraft
  onDraftChange: (draft: ExamFrameDraft) => void
  formats: readonly { id: string; name: string }[]
  problems: readonly ExamFrameProblem[]
  pending: boolean
  onSubmit: () => void
}

type TextField = 'edition' | 'effectiveFrom' | 'questionCount' | 'minutes' | 'maxScore' | 'firstNumber'

const BAND_PROBLEMS: readonly ExamFrameProblem[] = ['bands_empty', 'band_invalid', 'bands_start', 'bands_order', 'bands_over']
const POINT_PROBLEMS: readonly ExamFrameProblem[] = ['points_invalid', 'points_count', 'points_sum']

export function ExamFrameDialog({ open, onOpenChange, draft, onDraftChange, formats, problems, pending, onSubmit }: ExamFrameDialogProps) {
  const t = useT()
  const ids = { form: useId(), format: useId(), skill: useId(), edition: useId(), effectiveFrom: useId(), questionCount: useId(), minutes: useId(), maxScore: useId(), firstNumber: useId(), points: useId(), note: useId(), bands: useId() }
  const titleRef = useRef<HTMLHeadingElement>(null)
  const creating = draft.id === null
  const versioning = draft.status === 'active'
  const items = formats.map((format) => ({ value: format.id, label: format.name }))
  const set = (patch: Partial<ExamFrameDraft>) => onDraftChange({ ...draft, ...patch })
  const problemOf = (codes: readonly ExamFrameProblem[]) => codes.find((code) => problems.includes(code))
  const message = (code: ExamFrameProblem): string => {
    const max: Partial<Record<ExamFrameProblem, number>> = { edition_invalid: FRAME_EDITION_MAX, note_invalid: FRAME_NOTE_MAX, count_invalid: FRAME_COUNT_MAX, minutes_invalid: FRAME_MINUTES_MAX, score_invalid: FRAME_SCORE_MAX, first_invalid: FRAME_FIRST_MAX, band_invalid: FRAME_LEVEL_MAX }
    return t(`admin.exams.frames.problem.${code}` as MessageId, { max: max[code] ?? 0 })
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  const field = (name: TextField, label: string, problem: ExamFrameProblem | null, hint: string | null, inputMode: 'numeric' | 'text' = 'numeric') => {
    const invalid = problem !== null && problems.includes(problem)
    return (
      <Field data-invalid={invalid || undefined} data-disabled={pending || undefined}>
        <FieldLabel htmlFor={ids[name]}>{label}</FieldLabel>
        <Input id={ids[name]} size="compact" autoComplete="off" inputMode={inputMode} value={draft[name]} onChange={(event) => set({ [name]: event.target.value })} disabled={pending} aria-invalid={invalid || undefined} />
        {invalid && problem !== null ? <FieldError>{message(problem)}</FieldError> : hint === null ? null : <FieldDescription>{hint}</FieldDescription>}
      </Field>
    )
  }
  const pointsProblem = problemOf(POINT_PROBLEMS)
  const bandsProblem = problemOf(BAND_PROBLEMS)
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.cancel')} initialFocus={titleRef}>
        <DialogHeader>
          <DialogTitle ref={titleRef} tabIndex={-1}>
            {t(creating ? 'admin.exams.frames.dialog.createTitle' : versioning ? 'admin.exams.frames.dialog.versionTitle' : 'admin.exams.frames.dialog.editTitle')}
          </DialogTitle>
          <DialogDescription>{t(creating ? 'admin.exams.frames.dialog.createBody' : versioning ? 'admin.exams.frames.dialog.versionNote' : 'admin.exams.frames.dialog.editBody')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id={ids.form} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
            <FieldGroup>
            {creating ? (
              <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                <Field data-invalid={problems.includes('format_required') || undefined} data-disabled={pending || undefined}>
                  <FieldLabel htmlFor={ids.format}>{t('admin.exams.frames.field.format')}</FieldLabel>
                  <Select items={items} value={draft.formatId === '' ? null : draft.formatId} onValueChange={(value: string | null) => set({ formatId: value ?? '' })} disabled={pending}>
                    <SelectTrigger id={ids.format} size="sm" className="w-full" aria-invalid={problems.includes('format_required') || undefined}>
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
                <Field data-disabled={pending || undefined}>
                  <FieldLabel id={ids.skill}>{t('admin.exams.frames.field.skill')}</FieldLabel>
                  <ToggleGroup aria-labelledby={ids.skill} value={[draft.skill]} onValueChange={(value: string[]) => value[0] !== undefined && set({ skill: value[0] as FrameSkill })} disabled={pending}>
                    <ToggleGroupItem value="listening">{t('admin.exams.skills.listening')}</ToggleGroupItem>
                    <ToggleGroupItem value="reading">{t('admin.exams.skills.reading')}</ToggleGroupItem>
                  </ToggleGroup>
                </Field>
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
              {field('edition', t('admin.exams.frames.field.edition'), 'edition_invalid', t('admin.exams.frames.field.editionHint'), 'text')}
              {field('effectiveFrom', t('admin.exams.frames.field.effectiveFrom'), 'date_invalid', t('admin.exams.frames.field.effectiveFromHint'), 'text')}
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-6">
              {field('questionCount', t('admin.exams.frames.field.questionCount'), 'count_invalid', null)}
              {field('minutes', t('admin.exams.frames.field.minutes'), 'minutes_invalid', null)}
              {field('maxScore', t('admin.exams.frames.field.maxScore'), 'score_invalid', null)}
              {field('firstNumber', t('admin.exams.frames.field.firstNumber'), 'first_invalid', null)}
            </div>
            <Field data-invalid={pointsProblem !== undefined || undefined} data-disabled={pending || undefined}>
              <FieldLabel htmlFor={ids.points}>{t('admin.exams.frames.field.points')}</FieldLabel>
              <Textarea id={ids.points} value={draft.points} onChange={(event) => set({ points: event.target.value })} disabled={pending} aria-invalid={pointsProblem !== undefined || undefined} />
              {pointsProblem === undefined ? <FieldDescription>{t('admin.exams.frames.field.pointsHint')}</FieldDescription> : <FieldError>{message(pointsProblem)}</FieldError>}
            </Field>
            <Field data-invalid={bandsProblem !== undefined || undefined} data-disabled={pending || undefined}>
              <FieldLabel id={ids.bands}>{t('admin.exams.frames.field.bands')}</FieldLabel>
              <div className="flex min-w-0 items-center gap-3 type-label text-muted-foreground">
                <span className="flex-1">{t('admin.exams.frames.field.bandLevel')}</span>
                <span className="flex-1">{t('admin.exams.frames.field.bandMin')}</span>
                <span className="w-11 shrink-0" />
              </div>
              <ol aria-labelledby={ids.bands} className="flex flex-col gap-3">
                {draft.bands.map((band, index) => (
                  <li key={index} className="flex min-w-0 items-center gap-3">
                    <Input
                      size="compact"
                      inputMode="numeric"
                      className="flex-1"
                      aria-label={t('admin.exams.frames.field.bandLevelOf', { index: index + 1 })}
                      value={band.level}
                      onChange={(event) => set({ bands: draft.bands.map((one, at) => (at === index ? { ...one, level: event.target.value } : one)) })}
                      disabled={pending}
                    />
                    <Input
                      size="compact"
                      inputMode="numeric"
                      className="flex-1"
                      aria-label={t('admin.exams.frames.field.bandMinOf', { index: index + 1 })}
                      value={band.minTotal}
                      onChange={(event) => set({ bands: draft.bands.map((one, at) => (at === index ? { ...one, minTotal: event.target.value } : one)) })}
                      disabled={pending}
                    />
                    <Button type="button" variant="ghost" size="icon" aria-label={t('admin.exams.frames.removeBand', { index: index + 1 })} onClick={() => set({ bands: draft.bands.filter((_, at) => at !== index) })} disabled={pending}>
                      <XIcon aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ol>
              <div>
                <Button type="button" variant="outline" size="sm" onClick={() => set({ bands: [...draft.bands, { level: '', minTotal: '' }] })} disabled={pending}>
                  <PlusIcon data-icon="inline-start" aria-hidden="true" />
                  {t('admin.exams.frames.addBand')}
                </Button>
              </div>
              {bandsProblem === undefined ? <FieldDescription>{t('admin.exams.frames.field.bandsHint')}</FieldDescription> : <FieldError>{message(bandsProblem)}</FieldError>}
            </Field>
            <Field data-invalid={problems.includes('note_invalid') || undefined} data-disabled={pending || undefined}>
              <FieldLabel htmlFor={ids.note}>{t('admin.exams.frames.field.note')}</FieldLabel>
              <Textarea id={ids.note} value={draft.regulationNote} onChange={(event) => set({ regulationNote: event.target.value })} disabled={pending} aria-invalid={problems.includes('note_invalid') || undefined} />
              {problems.includes('note_invalid') ? <FieldError>{message('note_invalid')}</FieldError> : null}
            </Field>
          </FieldGroup>
          </form>
        </DialogBody>
        <DialogFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" form={ids.form} disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t(creating ? 'admin.exams.frames.create' : 'admin.exams.frames.save')}
            </Button>
          </ActionGroup>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
