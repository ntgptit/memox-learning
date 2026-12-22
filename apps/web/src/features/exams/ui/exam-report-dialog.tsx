import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import type { MessageId } from '@/l10n/messages'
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

import type { QuestionReportReason } from '../data/exam-reports'

const REPORT_REASONS: readonly QuestionReportReason[] = ['wrong_key', 'typo', 'audio_issue', 'image_issue', 'other']
const DETAIL_MAX_LENGTH = 500

const REASON_LABEL: Readonly<Record<QuestionReportReason, MessageId>> = {
  wrong_key: 'exam.report.reason.wrong_key',
  typo: 'exam.report.reason.typo',
  audio_issue: 'exam.report.reason.audio_issue',
  image_issue: 'exam.report.reason.image_issue',
  other: 'exam.report.reason.other',
}

export interface ExamReportDialogProps {
  number: number | null
  onOpenChange: (open: boolean) => void
  onSubmit: (reason: QuestionReportReason, detail: string) => Promise<void>
}

function ReportForm({
  number,
  pending,
  onPendingChange,
  onSubmit,
  onDone,
}: {
  number: number
  pending: boolean
  onPendingChange: (next: boolean) => void
  onSubmit: (reason: QuestionReportReason, detail: string) => Promise<void>
  onDone: () => void
}) {
  const t = useT()
  const [reason, setReason] = useState<QuestionReportReason>('wrong_key')
  const [detail, setDetail] = useState('')
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const send = () => {
    if (pending) return
    onPendingChange(true)
    onSubmit(reason, detail)
      .then(
        () => {
          toast.add({ title: t('exam.report.sent'), type: 'success' })
          if (mounted.current) onDone()
        },
        () => {
          toast.add({ title: t('exam.report.failed'), type: 'error', priority: 'high' })
        },
      )
      .finally(() => {
        if (mounted.current) onPendingChange(false)
      })
  }

  return (
    <>
      <ResponsiveOverlayHeader>
        <ResponsiveOverlayTitle>{t('exam.report.title', { number })}</ResponsiveOverlayTitle>
        <ResponsiveOverlayDescription>{t('exam.report.description')}</ResponsiveOverlayDescription>
      </ResponsiveOverlayHeader>
      <ResponsiveOverlayBody className="gap-4">
        <Field>
          <FieldLabel>{t('exam.report.reasonLabel')}</FieldLabel>
          <RadioGroup value={reason} onValueChange={(value) => setReason(value as QuestionReportReason)} disabled={pending} aria-label={t('exam.report.reasonLabel')}>
            {REPORT_REASONS.map((item) => (
              <RadioGroupItem key={item} value={item} variant="choice">
                <span className="type-body text-foreground">{t(REASON_LABEL[item])}</span>
              </RadioGroupItem>
            ))}
          </RadioGroup>
        </Field>
        <Field>
          <FieldLabel htmlFor="exam-report-detail">{t('exam.report.detailLabel')}</FieldLabel>
          <Textarea
            id="exam-report-detail"
            value={detail}
            maxLength={DETAIL_MAX_LENGTH}
            placeholder={t('exam.report.detailPlaceholder')}
            onChange={(event) => setDetail(event.target.value.slice(0, DETAIL_MAX_LENGTH))}
            disabled={pending}
          />
          <FieldDescription>{t('exam.note.count', { count: detail.length, max: DETAIL_MAX_LENGTH })}</FieldDescription>
        </Field>
      </ResponsiveOverlayBody>
      <ResponsiveOverlayFooter>
        <ActionGroup className="sm:justify-end">
          <ResponsiveOverlayClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
          <Button onClick={send} disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {t('exam.report.submit')}
          </Button>
        </ActionGroup>
      </ResponsiveOverlayFooter>
    </>
  )
}

export function ExamReportDialog({ number, onOpenChange, onSubmit }: ExamReportDialogProps) {
  const t = useT()
  const [pending, setPending] = useState(false)
  return (
    <ResponsiveOverlay open={number !== null} onOpenChange={(open) => !pending && onOpenChange(open)}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        {number === null ? null : (
          <ReportForm
            key={number}
            number={number}
            pending={pending}
            onPendingChange={setPending}
            onSubmit={onSubmit}
            onDone={() => onOpenChange(false)}
          />
        )}
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
