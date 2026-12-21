import { CornerDownRightIcon, InfoIcon, ListChecksIcon, TimerIcon, type LucideIcon } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FieldDescription } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { SettingsGroup, SettingsRow, SettingsRowIcon, SettingsRowText } from '@/shared/ui'

import type { AttemptMode, Skill } from '../domain/exam-model'
import { missingChoices, modesOf, skillFor, type StartDraft } from '../domain/start-settings'

import { minutesOf, SKILL_LABEL, type Translate } from './use-exam-text'

export interface SettingsOption {
  mode: AttemptMode
  skill: Skill | null
  questions: number
  seconds: number
  points: number
}

export interface ExamSettingsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  options: readonly SettingsOption[]
  initial: StartDraft
  onStart: (draft: StartDraft, option: SettingsOption) => void
  pending: boolean
  error: string | null
}

const keyOf = (skill: Skill | null) => skill ?? 'full'

const scopeDetail = (t: Translate, option: SettingsOption) => t('exam.settings.scopeDetail', { questions: option.questions, points: option.points, minutes: minutesOf(option.seconds) })

function startLabel(t: Translate, draft: StartDraft, option: SettingsOption | null): string {
  if (option === null || missingChoices(draft).length > 0) return t('exam.start.confirm')
  const minutes = minutesOf(option.seconds)
  if (draft.mode === 'mock') return t('exam.settings.startMock', { minutes })
  return draft.timed ? t('exam.settings.startTimed', { minutes }) : t('exam.settings.startUntimed')
}

function SwitchRow({ label, hint, checked, onChange, disabled, nested = false }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void; disabled: boolean; nested?: boolean }) {
  const id = useId()
  const titleId = useId()
  return (
    <SettingsRow data-part="settings/row" className={cn(nested && 'bg-surface-tint')}>
      {nested ? <CornerDownRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" /> : null}
      <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer">
        <SettingsRowText titleId={titleId} title={label} description={hint} />
      </label>
      <Switch id={id} aria-labelledby={titleId} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </SettingsRow>
  )
}

const MODE_CARD = {
  mock: { icon: TimerIcon, tone: 'exam', title: 'exam.settings.mode.mock', hint: 'exam.settings.mode.mockHint' },
  practice: { icon: ListChecksIcon, tone: 'progress', title: 'exam.settings.mode.practice', hint: 'exam.settings.mode.practiceHint' },

} as const satisfies Record<AttemptMode, { icon: LucideIcon; tone: 'exam' | 'progress'; title: string; hint: string }>

function ModeCards({ t, modes, value, onChange, disabled }: { t: Translate; modes: readonly AttemptMode[]; value: AttemptMode | null; onChange: (mode: AttemptMode) => void; disabled: boolean }) {
  const baseId = useId()
  return (
    <ToggleGroup
      aria-label={t('exam.settings.mode')}
      data-part="settings/modes"
      variant="option"
      size="option"
      spacing={3}
      disabled={disabled}
      value={value === null ? [] : [value]}
      onValueChange={(next: string[]) => next[0] !== undefined && onChange(next[0] as AttemptMode)}
      className="grid w-full grid-cols-2 items-stretch large-type:max-sm:grid-cols-1"
    >
      {modes.map((mode) => {
        const card = MODE_CARD[mode]
        return (
          <ToggleGroupItem
            key={mode}
            value={mode}
            aria-labelledby={`${baseId}-${mode}`}
            aria-describedby={`${baseId}-${mode}-hint`}
            className="flex-col gap-3"
          >
            <SettingsRowIcon icon={card.icon} tone={card.tone} />
            <span className="flex flex-col gap-1 text-left">
              <span id={`${baseId}-${mode}`} className="type-item text-foreground">
                {t(card.title)}
              </span>
              <span id={`${baseId}-${mode}-hint`} className="type-meta text-pretty text-muted-foreground">
                {t(card.hint)}
              </span>
            </span>
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}

function SettingsBody({ t, draft, options, change, pending }: { t: Translate; draft: StartDraft; options: readonly SettingsOption[]; change: (next: Partial<StartDraft>) => void; pending: boolean }) {
  const modes = modesOf(options)
  const parts = options.filter((option) => option.mode === draft.mode)
  const partLabelId = useId()
  return (
    <div className="flex flex-col gap-6">
      {modes.length > 1 ? <ModeCards t={t} modes={modes} value={draft.mode} onChange={(mode) => change({ mode, skill: skillFor(options, mode, draft.skill) })} disabled={pending} /> : null}
      {parts.length > 1 ? (
        <div className="flex flex-col gap-2.5">
          <span id={partLabelId} className="type-label text-muted-foreground">
            {t('exam.settings.part')}
          </span>
          <RadioGroup aria-labelledby={partLabelId} value={keyOf(draft.skill)} onValueChange={(value: string) => change({ skill: value === 'full' ? null : (value as Skill) })} disabled={pending} className="gap-2">
            {parts.map((part) => (
              <RadioGroupItem key={keyOf(part.skill)} value={keyOf(part.skill)} variant="choice" className="items-center">
                <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
                  <span className="type-item">{part.skill === null ? t('exam.settings.part.full') : t(SKILL_LABEL[part.skill])}</span>
                  <span className="type-meta text-muted-foreground tabular-nums">{scopeDetail(t, part)}</span>
                </span>
              </RadioGroupItem>
            ))}
          </RadioGroup>
        </div>
      ) : parts[0] === undefined ? null : (
        <p data-part="settings/scope" className="type-meta text-muted-foreground tabular-nums">
          {scopeDetail(t, parts[0])}
        </p>
      )}
      {draft.mode === null ? null : (
        <div className="flex flex-col gap-3">
          <SettingsGroup data-part="settings/group">
            {draft.mode === 'practice' ? (
              <>
                <SwitchRow label={t('exam.settings.timed')} hint={t('exam.settings.timedHint')} checked={draft.timed} onChange={(timed) => change({ timed })} disabled={pending} />
                {draft.timed ? <SwitchRow nested label={t('exam.settings.autoSubmit')} checked={draft.autoSubmit} onChange={(autoSubmit) => change({ autoSubmit })} disabled={pending} /> : null}
                <SwitchRow label={t('exam.settings.checkEach')} hint={t('exam.settings.checkEachHint')} checked={draft.checkEach} onChange={(checkEach) => change({ checkEach })} disabled={pending} />
              </>
            ) : (
              <SwitchRow label={t('exam.settings.strictAudio')} checked={draft.strictAudio} onChange={(strictAudio) => change({ strictAudio })} disabled={pending} />
            )}
            <SwitchRow label={t('exam.options.autoAdvance')} checked={draft.autoAdvance} onChange={(autoAdvance) => change({ autoAdvance })} disabled={pending} />
          </SettingsGroup>
          {draft.mode === 'mock' ? (
            <p data-part="settings/note" className="flex items-start gap-2 type-meta text-pretty text-muted-foreground">
              <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {t('exam.start.mockWarning')}
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}

function SettingsFooter({ t, draft, option, pending, error, onStart }: { t: Translate; draft: StartDraft; option: SettingsOption | null; pending: boolean; error: string | null; onStart: () => void }) {
  const incomplete = option === null || missingChoices(draft).length > 0
  return (
    <div className="flex w-full flex-col gap-3">
      {error === null ? null : (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {incomplete ? <FieldDescription className="text-center">{t('exam.settings.incomplete')}</FieldDescription> : null}
      <Button size="lg" className="w-full" disabled={pending || incomplete} onClick={onStart}>
        {pending ? <Spinner data-icon="inline-start" /> : null}
        {pending ? t('exam.detail.pending') : startLabel(t, draft, option)}
      </Button>
    </div>
  )
}

function Frame({ open, onOpenChange, title, description, footer, children }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; footer: ReactNode; children: ReactNode }) {
  const t = useT()
  const isMobile = useIsMobile()
  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" closeLabel={t('common.close')}>
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription>{description}</SheetDescription>
          </SheetHeader>
          <SheetBody>{children}</SheetBody>
          <SheetFooter>{footer}</SheetFooter>
        </SheetContent>
      </Sheet>
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('common.close')} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        <DialogFooter>{footer}</DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ExamSettingsSheet({ open, onOpenChange, title, options, initial, onStart, pending, error }: ExamSettingsSheetProps) {
  const t = useT()
  const [edits, setEdits] = useState<StartDraft | null>(null)
  const draft = edits ?? initial
  const option = options.find((candidate) => candidate.mode === draft.mode && candidate.skill === draft.skill) ?? null
  const close = (next: boolean) => {
    if (pending) return
    if (!next) setEdits(null)
    onOpenChange(next)
  }
  return (
    <Frame
      open={open}
      onOpenChange={close}
      title={t('exam.settings.title')}
      description={title}
      footer={<SettingsFooter t={t} draft={draft} option={option} pending={pending} error={error} onStart={() => option !== null && onStart(draft, option)} />}
    >
      <SettingsBody t={t} draft={draft} options={options} change={(next) => setEdits({ ...draft, ...next })} pending={pending} />
    </Frame>
  )
}
