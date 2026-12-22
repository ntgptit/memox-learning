import { useCallback, useId, useRef, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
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

import type { ExamFormat } from '../data/exam-catalogue'
import type { ExamTargetInput } from '../data/exam-mistake-store'
import { DAILY_MINUTE_OPTIONS, type ExamTarget } from '../domain/readiness'

export interface ExamTargetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  format: ExamFormat | null
  formats: readonly ExamFormat[]
  targets: readonly ExamTarget[]
  scaleLevels?: Readonly<Record<string, readonly number[]>>
  onSave: (input: ExamTargetInput) => Promise<unknown>
  onClear?: (targetId: string) => Promise<void>
}

const NO_LEVELS: readonly number[] = []
const NO_SCALE_LEVELS: Readonly<Record<string, readonly number[]>> = {}

function rangeLevels(format: ExamFormat): number[] {
  const min = Math.max(1, format.levelMin ?? 1)
  const max = Math.max(min, format.levelMax ?? 6)
  return Array.from({ length: max - min + 1 }, (_, idx) => min + idx)
}

function levelsFor(format: ExamFormat, scaleLevels: readonly number[], savedLevel: number | null): number[] {
  const levels = scaleLevels.length > 0 ? [...scaleLevels] : rangeLevels(format)
  if (savedLevel !== null && !levels.includes(savedLevel)) levels.push(savedLevel)
  return [...new Set(levels)].toSorted((a, b) => a - b)
}

function TargetForm({
  format,
  initial,
  scaleLevels,
  formatField,
  pending,
  runMutation,
  onSave,
  onClear,
  onDone,
}: {
  format: ExamFormat
  initial: ExamTarget | null
  scaleLevels: readonly number[]
  formatField: ReactNode
  pending: boolean
  runMutation: (mutation: () => Promise<void>) => Promise<void>
  onSave: (input: ExamTargetInput) => Promise<unknown>
  onClear?: (targetId: string) => Promise<void>
  onDone: () => void
}) {
  const t = useT()
  const dateId = useId()
  const scoreId = useId()
  const levels = levelsFor(format, scaleLevels, initial?.targetLevel ?? null)
  const [targetLevel, setTargetLevel] = useState(initial?.targetLevel ?? levels[levels.length - 1] ?? format.levelMax ?? 6)
  const [examDate, setExamDate] = useState(initial?.examDate ?? '')
  const [dailyMinutes, setDailyMinutes] = useState(initial?.dailyMinutes ?? 15)
  const [targetScore, setTargetScore] = useState(initial?.targetScore == null ? '' : String(initial.targetScore))
  const [confirmClear, setConfirmClear] = useState(false)

  const MAX_TARGET_SCORE = 10_000
  const parsedScore = targetScore.trim() === '' ? null : Number(targetScore)
  const scoreInvalid = parsedScore !== null && (!Number.isFinite(parsedScore) || parsedScore < 1 || parsedScore > MAX_TARGET_SCORE)
  const levelInvalid = !levels.includes(targetLevel)

  const handleSave = async () => {
    if (scoreInvalid || levelInvalid) return
    await runMutation(async () => {
      await onSave({
        formatId: format.id,
        targetLevel,
        examDate: examDate.trim() === '' ? null : examDate.trim(),
        dailyMinutes,
        targetScore: parsedScore !== null ? Math.round(parsedScore) : null,
      })
      onDone()
    })
  }

  const handleClear = async () => {
    if (initial === null || onClear === undefined) return
    await runMutation(async () => {
      await onClear(initial.id)
      setConfirmClear(false)
      onDone()
    })
  }

  return (
    <>
      <ResponsiveOverlayHeader>
        <ResponsiveOverlayTitle>{t('exam.target.title')}</ResponsiveOverlayTitle>
        <ResponsiveOverlayDescription>{t('exam.target.description', { format: format.name })}</ResponsiveOverlayDescription>
      </ResponsiveOverlayHeader>

      <ResponsiveOverlayBody contentClassName="flex flex-col gap-4">
        {formatField}
        <Field>
          <FieldLabel>{t('exam.target.levelLabel')}</FieldLabel>
          <ToggleGroup
            value={[String(targetLevel)]}
            onValueChange={(values) => {
              const first = values[0]
              if (first !== undefined) setTargetLevel(Number(first))
            }}
            aria-label={t('exam.target.levelLabel')}
            className="flex-wrap"
          >
            {levels.map((level) => (
              <ToggleGroupItem key={level} value={String(level)}>
                {t('exam.level', { level })}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {levelInvalid ? <FieldError>{t('exam.target.levelGone')}</FieldError> : null}
          {scaleLevels.length === 0 ? <FieldDescription>{t('exam.target.scaleUnknown')}</FieldDescription> : null}
        </Field>

        <Field>
          <FieldLabel htmlFor={dateId}>{t('exam.target.dateLabel')}</FieldLabel>
          <Input id={dateId} type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} disabled={pending} />
        </Field>

        <Field>
          <FieldLabel>{t('exam.target.dailyLabel')}</FieldLabel>
          <ToggleGroup
            value={[String(dailyMinutes)]}
            onValueChange={(values) => {
              const first = values[0]
              if (first !== undefined) setDailyMinutes(Number(first))
            }}
            aria-label={t('exam.target.dailyLabel')}
            className="flex-wrap"
          >
            {DAILY_MINUTE_OPTIONS.map((minutes) => (
              <ToggleGroupItem key={minutes} value={String(minutes)}>
                {t('exam.target.minutesOption', { minutes })}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>

        <Field>
          <FieldLabel htmlFor={scoreId}>{t('exam.target.scoreLabel')}</FieldLabel>
          <Input
            id={scoreId}
            type="number"
            min={1}
            max={500}
            value={targetScore}
            onChange={(event) => setTargetScore(event.target.value)}
            placeholder={t('exam.target.scorePlaceholder')}
            disabled={pending}
          />
        </Field>
      </ResponsiveOverlayBody>

      <ResponsiveOverlayFooter>
        <ActionGroup className="w-full sm:justify-end">
          {initial !== null && onClear !== undefined ? (
            <Button variant="ghost" disabled={pending} onClick={() => setConfirmClear(true)} className="sm:mr-auto">
              {t('exam.target.clear')}
            </Button>
          ) : null}
          <ResponsiveOverlayClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
          <Button onClick={() => void handleSave()} disabled={pending || scoreInvalid || levelInvalid}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {t('exam.target.save')}
          </Button>
        </ActionGroup>
      </ResponsiveOverlayFooter>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={(open) => !open && !pending && setConfirmClear(false)}
        title={t('exam.target.clearTitle')}
        description={t('exam.target.clearBody')}
        confirmLabel={t('exam.target.clear')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => void handleClear()}
        destructive
        pending={pending}
      />
    </>
  )
}

function FormatField({ formats, value, disabled, onChange }: { formats: readonly ExamFormat[]; value: string; disabled: boolean; onChange: (formatId: string) => void }) {
  const t = useT()
  const formatId = useId()
  const items = formats.map((format) => ({ value: format.id, label: format.name }))
  return (
    <Field>
      <FieldLabel htmlFor={formatId}>{t('exam.target.formatLabel')}</FieldLabel>
      <Select items={items} value={value} disabled={disabled} onValueChange={(next: string | null) => next !== null && onChange(next)}>
        <SelectTrigger id={formatId} className="w-full">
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

function TargetDialogBody({ format, formats, targets, scaleLevels = NO_SCALE_LEVELS, onSave, onClear, onDone }: Omit<ExamTargetDialogProps, 'open' | 'onOpenChange' | 'format'> & { format: ExamFormat; onDone: () => void }) {
  const [chosenId, setChosenId] = useState(format.id)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  const runMutation = useCallback(async (mutation: () => Promise<void>) => {
    if (inFlight.current) return
    inFlight.current = true
    setPending(true)
    try {
      await mutation()
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }, [])
  const chosen = formats.find((candidate) => candidate.id === chosenId) ?? format
  const initial = targets.find((target) => target.formatId === chosen.id) ?? null
  return (
    <TargetForm
      key={`${chosen.id}:${initial?.id ?? 'new'}:${initial?.updatedAt ?? ''}`}
      format={chosen}
      initial={initial}
      scaleLevels={scaleLevels[chosen.id] ?? NO_LEVELS}
      formatField={formats.length > 1 ? <FormatField formats={formats} value={chosen.id} disabled={pending} onChange={setChosenId} /> : null}
      pending={pending}
      runMutation={runMutation}
      onSave={onSave}
      onClear={onClear}
      onDone={onDone}
    />
  )
}

export function ExamTargetDialog({ open, onOpenChange, format, formats, targets, scaleLevels, onSave, onClear }: ExamTargetDialogProps) {
  const t = useT()
  return (
    <ResponsiveOverlay open={open && format !== null} onOpenChange={onOpenChange}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        {format === null ? null : <TargetDialogBody key={format.id} format={format} formats={formats} targets={targets} scaleLevels={scaleLevels} onSave={onSave} onClear={onClear} onDone={() => onOpenChange(false)} />}
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
