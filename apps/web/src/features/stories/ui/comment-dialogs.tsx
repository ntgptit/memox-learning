import { useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ConfirmDialog,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

import { REPORT_NOTE_MAX_LENGTH, REPORT_REASON_MESSAGES, REPORT_REASONS, type ReportReason } from '../domain/story-comments'

function ReportForm({ busy, onCancel, onSend }: { busy: boolean; onCancel: () => void; onSend: (reason: ReportReason, note: string | null) => void }) {
  const t = useT()
  const noteId = useId()
  const [reason, setReason] = useState<ReportReason>('spam')
  const [note, setNote] = useState('')
  const trimmed = note.trim()
  const ready = !busy && (reason !== 'other' || trimmed !== '')
  return (
    <>
      <ResponsiveOverlayBody className="gap-4">
        <FieldSet>
          <FieldLegend variant="label">{t('story.comments.reason')}</FieldLegend>
          <ToggleGroup
            value={[reason]}
            onValueChange={(value: string[]) => {
              const next = REPORT_REASONS.find((candidate) => candidate === value[0])
              if (next !== undefined) setReason(next)
            }}
            className="flex-wrap"
          >
            {REPORT_REASONS.map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {t(REPORT_REASON_MESSAGES[value])}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldSet>
        <Field>
          <FieldLabel htmlFor={noteId}>{t('story.comments.reportNote')}</FieldLabel>
          <Textarea id={noteId} value={note} maxLength={REPORT_NOTE_MAX_LENGTH} required={reason === 'other'} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </ResponsiveOverlayBody>
      <ResponsiveOverlayFooter>
        <ActionGroup className="sm:justify-end">
          <Button variant="outline" disabled={busy} onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button disabled={!ready} onClick={() => onSend(reason, trimmed === '' ? null : trimmed)}>
            {busy ? <Spinner data-icon="inline-start" /> : null}
            {t('story.comments.reportSend')}
          </Button>
        </ActionGroup>
      </ResponsiveOverlayFooter>
    </>
  )
}

export function ReportCommentDialog({ open, busy, onClose, onSend }: { open: boolean; busy: boolean; onClose: () => void; onSend: (reason: ReportReason, note: string | null) => void }) {
  const t = useT()
  return (
    <ResponsiveOverlay open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('story.comments.reportTitle')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('story.comments.reportBody')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        {open ? <ReportForm busy={busy} onCancel={onClose} onSend={onSend} /> : null}
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}

export function DeleteCommentDialog({ open, busy, onClose, onConfirm }: { open: boolean; busy: boolean; onClose: () => void; onConfirm: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => !next && !busy && onClose()}
      title={t('story.comments.deleteTitle')}
      description={t('story.comments.deleteBody')}
      confirmLabel={t('story.comments.delete')}
      cancelLabel={t('common.cancel')}
      onConfirm={onConfirm}
      destructive
      pending={busy}
    />
  )
}
