import { useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import type { StartChoice } from '../screens/exam-detail-model'

import { minutesOf, scopeLine } from './use-exam-text'

const keyOf = (choice: StartChoice) => choice.skill ?? 'full'

export interface ExamStartDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  choices: readonly StartChoice[]
  initial: StartChoice | null
  onStart: (choice: StartChoice) => void
  pending: boolean
  error: string | null
}

export function ExamStartDialog({ open, onOpenChange, choices, initial, onStart, pending, error }: ExamStartDialogProps) {
  const t = useT()
  const [picked, setPicked] = useState<string | null>(null)
  const chosen = choices.find((choice) => keyOf(choice) === picked) ?? initial ?? choices[0] ?? null
  const close = (next: boolean) => {
    if (pending) return
    if (!next) setPicked(null)
    onOpenChange(next)
  }
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('exam.start.title')}</DialogTitle>
          <DialogDescription>{t('exam.start.description')}</DialogDescription>
        </DialogHeader>
        <RadioGroup aria-label={t('exam.start.choose')} value={chosen === null ? '' : keyOf(chosen)} onValueChange={(value: string) => setPicked(value)} disabled={pending}>
          {choices.map((choice) => (
            <RadioGroupItem key={keyOf(choice)} value={keyOf(choice)} variant="choice">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="type-item">{scopeLine(t, choice.mode, choice.skill)}</span>
                <span className="type-meta text-muted-foreground">
                  {choice.mode === 'mock'
                    ? t('exam.start.choiceDetail', { questions: choice.questions, minutes: minutesOf(choice.seconds) })
                    : t('exam.start.practiceChoiceDetail', { questions: choice.questions })}
                </span>
              </span>
            </RadioGroupItem>
          ))}
        </RadioGroup>
        {chosen?.mode === 'mock' ? <p className="type-meta text-muted-foreground">{t('exam.start.mockWarning')}</p> : null}
        {error === null ? null : (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
          <Button disabled={pending || chosen === null} onClick={() => chosen !== null && onStart(chosen)}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {pending ? t('exam.detail.pending') : t('exam.start.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export interface ExamDownloadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onFetch: (keep: boolean) => void
  online: boolean
}

export function ExamDownloadDialog({ open, onOpenChange, onFetch, online }: ExamDownloadDialogProps) {
  const t = useT()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('exam.download.title')}</DialogTitle>
          <DialogDescription>{online ? t('exam.download.body') : t('exam.download.offline')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={!online} onClick={() => onFetch(false)}>
            {t('exam.download.passing')}
          </Button>
          <Button disabled={!online} onClick={() => onFetch(true)}>
            {t('exam.download.keep')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
