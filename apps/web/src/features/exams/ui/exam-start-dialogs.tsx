import { useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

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
    <ResponsiveOverlay open={open} onOpenChange={close}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('exam.start.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('exam.start.description')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody contentClassName="flex flex-col gap-4">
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
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <ResponsiveOverlayClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
            <Button disabled={pending || chosen === null} onClick={() => chosen !== null && onStart(chosen)}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {pending ? t('exam.detail.pending') : t('exam.start.confirm')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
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
    <ResponsiveOverlay open={open} onOpenChange={onOpenChange}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('exam.download.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{online ? t('exam.download.body') : t('exam.download.offline')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <Button variant="outline" disabled={!online} onClick={() => onFetch(false)}>
              {t('exam.download.passing')}
            </Button>
            <Button disabled={!online} onClick={() => onFetch(true)}>
              {t('exam.download.keep')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
