import { useId, useState } from 'react'

import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import { checkPremiumRevoke, PREMIUM_REASON_MAX } from '../domain/premium-grant'

export interface PremiumRevokeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  pending: boolean
  onConfirm: (reason: string) => void
}

export function PremiumRevokeDialog({ open, onOpenChange, pending, onConfirm }: PremiumRevokeDialogProps) {
  const t = useT()
  const reasonId = useId()
  const [reason, setReason] = useState('')
  const check = checkPremiumRevoke(reason)
  const tooLong = !check.ok && check.problem === 'reason_too_long'
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => !pending && onOpenChange(next)}
      title={t('admin.coins.revoke.title')}
      description={t('admin.coins.revoke.body')}
      confirmLabel={t('admin.coins.revoke.confirm')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      confirmDisabled={!check.ok}
      onConfirm={() => check.ok && onConfirm(check.reason)}
    >
      <Field data-invalid={tooLong || undefined} data-disabled={pending || undefined}>
        <FieldLabel htmlFor={reasonId}>{t('admin.coins.reason')}</FieldLabel>
        <Textarea id={reasonId} required value={reason} onChange={(event) => setReason(event.target.value)} disabled={pending} aria-invalid={tooLong || undefined} />
        {tooLong ? <FieldError>{t('admin.coins.problem.reason_too_long', { max: PREMIUM_REASON_MAX })}</FieldError> : <FieldDescription>{t('admin.coins.grant.reasonHint', { max: PREMIUM_REASON_MAX })}</FieldDescription>}
      </Field>
    </ConfirmDialog>
  )
}
