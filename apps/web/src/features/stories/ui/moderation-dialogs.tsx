import { useId, useState } from 'react'

import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import { BAN_DURATIONS, isModerationReasonValid, MODERATION_REASON_MAX_LENGTH, type BanDuration } from '../domain/story-moderation'

function ReasonField({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (value: string) => void }) {
  const t = useT()
  const id = useId()
  return (
    <Field data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={id}>{t('admin.stories.comments.reasonLabel')}</FieldLabel>
      <Textarea id={id} required maxLength={MODERATION_REASON_MAX_LENGTH} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      <FieldDescription>{t('common.charactersLeft', { count: MODERATION_REASON_MAX_LENGTH - value.length })}</FieldDescription>
    </Field>
  )
}

export function HideCommentDialog({ pending = false, onSubmit, onClose }: { pending?: boolean; onSubmit: (reason: string) => void; onClose: () => void }) {
  const t = useT()
  const [reason, setReason] = useState('')
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t('admin.stories.comments.hideTitle')}
      description={t('admin.stories.comments.hideBody')}
      confirmLabel={t('admin.stories.comments.hideConfirm')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      confirmDisabled={!isModerationReasonValid(reason)}
      onConfirm={() => onSubmit(reason.trim())}
    >
      <ReasonField value={reason} disabled={pending} onChange={setReason} />
    </ConfirmDialog>
  )
}

export function DeleteCommentDialog({ pending = false, onConfirm, onClose }: { pending?: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t('admin.stories.comments.deleteTitle')}
      description={t('admin.stories.comments.deleteBody')}
      confirmLabel={t('admin.stories.comments.delete')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}

export function BanCommenterDialog({ name, pending = false, onSubmit, onClose }: { name: string; pending?: boolean; onSubmit: (duration: BanDuration, reason: string) => void; onClose: () => void }) {
  const t = useT()
  const [duration, setDuration] = useState<BanDuration>('7d')
  const [reason, setReason] = useState('')
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t('admin.stories.comments.banTitle', { name })}
      description={t('admin.stories.comments.banBody')}
      confirmLabel={t('admin.stories.comments.banConfirm')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      confirmDisabled={!isModerationReasonValid(reason)}
      onConfirm={() => onSubmit(duration, reason.trim())}
    >
      <FieldGroup>
        <FieldSet data-disabled={pending || undefined} className="min-w-0">
          <FieldLegend variant="label">{t('admin.stories.comments.duration')}</FieldLegend>
          <RadioGroup value={duration} onValueChange={(value: unknown) => typeof value === 'string' && setDuration(value as BanDuration)} disabled={pending} className="grid grid-cols-2 gap-3">
            {BAN_DURATIONS.map((value) => (
              <Field key={value} orientation="horizontal">
                <RadioGroupItem value={value} id={`ban-${value}`} />
                <FieldLabel htmlFor={`ban-${value}`}>{t(`admin.stories.comments.duration.${value}`)}</FieldLabel>
              </Field>
            ))}
          </RadioGroup>
        </FieldSet>
        <ReasonField value={reason} disabled={pending} onChange={setReason} />
      </FieldGroup>
    </ConfirmDialog>
  )
}
