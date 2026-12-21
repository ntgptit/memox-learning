import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group'
import { daysToMs, msToDays, SRS_LEARNING_POSITIONS, validateIntervals, type IntervalIssue, type SrsLearningPosition } from '@/features/srs'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'

type Intervals = Readonly<Record<SrsLearningPosition, number>>

const ISSUE_MESSAGE: Readonly<Record<IntervalIssue, MessageId>> = {
  not_integer: 'settings.srs.issue.notNumber',
  below_minimum: 'settings.srs.issue.belowMinimum',
  above_maximum: 'settings.srs.issue.aboveMaximum',
  not_after_previous: 'settings.srs.issue.notAfterPrevious',
  not_before_next: 'settings.srs.issue.notBeforeNext',
}

function daysOf(intervals: Intervals): Record<SrsLearningPosition, string> {
  return Object.fromEntries(SRS_LEARNING_POSITIONS.map((position) => [position, String(msToDays(intervals[position]))])) as Record<SrsLearningPosition, string>
}

function intervalsOf(days: Readonly<Record<SrsLearningPosition, string>>): Intervals {
  return Object.fromEntries(SRS_LEARNING_POSITIONS.map((position) => [position, /^\d+$/.test(days[position].trim()) ? daysToMs(Number(days[position])) : Number.NaN])) as Intervals
}

export interface SrsIntervalsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  intervals: Intervals
  onSave: (intervals: Intervals) => Promise<void>
}

export function SrsIntervalsDialog({ open, onOpenChange, intervals, onSave }: SrsIntervalsDialogProps) {
  return <Dialog open={open} onOpenChange={onOpenChange}>{open ? <IntervalsForm intervals={intervals} onOpenChange={onOpenChange} onSave={onSave} /> : null}</Dialog>
}

function IntervalsForm({ intervals, onOpenChange, onSave }: Omit<SrsIntervalsDialogProps, 'open'>) {
  const t = useT()
  const [days, setDays] = useState(() => daysOf(intervals))
  const [checked, setChecked] = useState(false)
  const [saving, setSaving] = useState(false)
  const typed = intervalsOf(days)
  const issues = checked ? validateIntervals(typed) : {}

  const submit = async () => {
    setChecked(true)
    if (Object.keys(validateIntervals(typed)).length > 0) return
    setSaving(true)
    try {
      await onSave(typed)
      onOpenChange(false)
    } catch {
    } finally {
      setSaving(false)
    }
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{t('settings.srs.intervals')}</DialogTitle>
        <DialogDescription>{t('settings.srs.intervalsHint')}</DialogDescription>
      </DialogHeader>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
        className="flex min-h-0 flex-col gap-6"
      >
        <DialogBody>
          <FieldGroup className="grid grid-cols-1 sm:grid-cols-2">
            {SRS_LEARNING_POSITIONS.map((position) => {
              const issue = issues[position]
              const id = `srs-interval-${position}`
              return (
                <Field key={position} data-invalid={issue === undefined ? undefined : true}>
                  <FieldLabel htmlFor={id}>{t('settings.srs.box', { position })}</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id={id}
                      inputMode="numeric"
                      autoComplete="off"
                      aria-invalid={issue === undefined ? undefined : true}
                      value={days[position]}
                      onChange={(event) => setDays((current) => ({ ...current, [position]: event.target.value }))}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText>{t('settings.srs.unitDays')}</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                  {issue === undefined ? null : <FieldError>{t(ISSUE_MESSAGE[issue])}</FieldError>}
                </Field>
              )
            })}
          </FieldGroup>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={saving}>
            {t('settings.srs.done')}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
