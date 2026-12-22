import { useId } from 'react'

import { Field, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import { REASON_MAX_LENGTH, type BlockPeriod } from '../domain/support-admin'

function ReasonField({ label, reason, onReasonChange, pending }: { label: string; reason: string; onReasonChange: (reason: string) => void; pending: boolean }) {
  const id = useId()
  return (
    <Field data-disabled={pending || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea id={id} rows={2} required maxLength={REASON_MAX_LENGTH} value={reason} onChange={(event) => onReasonChange(event.target.value)} disabled={pending} />
    </Field>
  )
}

interface ReasonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  reason: string
  onReasonChange: (reason: string) => void
  pending: boolean
  onConfirm: () => void
}

export function HideMessageDialog({ open, onOpenChange, reason, onReasonChange, pending, onConfirm }: ReasonDialogProps) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('support.admin.hide.title')}
      description={t('support.admin.hide.body')}
      confirmLabel={t('support.admin.hide.confirm')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      confirmDisabled={reason.trim() === ''}
      onConfirm={onConfirm}
    >
      <ReasonField label={t('support.admin.hide.reason')} reason={reason} onReasonChange={onReasonChange} pending={pending} />
    </ConfirmDialog>
  )
}

export function BlockUserDialog({ period, onPeriodChange, ...props }: ReasonDialogProps & { period: BlockPeriod; onPeriodChange: (period: BlockPeriod) => void }) {
  const t = useT()
  const periods: readonly BlockPeriod[] = ['day', 'week', 'forever']
  return (
    <ConfirmDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('support.admin.block.title')}
      description={t('support.admin.block.body')}
      confirmLabel={t('support.admin.block.confirm')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={props.pending}
      confirmDisabled={props.reason.trim() === ''}
      onConfirm={props.onConfirm}
    >
      <div className="flex flex-col gap-4">
        <ToggleGroup
          aria-label={t('support.admin.block.period')}
          value={[period]}
          onValueChange={(value: string[]) => {
            const next = periods.find((candidate) => candidate === value[0])
            if (next !== undefined) onPeriodChange(next)
          }}
          className="grid w-full grid-cols-3"
        >
          {periods.map((value) => (
            <ToggleGroupItem key={value} value={value} disabled={props.pending}>
              {t(`support.admin.block.${value}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ReasonField label={t('support.admin.block.reason')} reason={props.reason} onReasonChange={props.onReasonChange} pending={props.pending} />
      </div>
    </ConfirmDialog>
  )
}

export function UnblockUserDialog({ open, onOpenChange, pending, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; pending: boolean; onConfirm: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('support.admin.unblock.title')}
      description={t('support.admin.unblock.body')}
      confirmLabel={t('support.admin.unblock.confirm')}
      cancelLabel={t('common.cancel')}
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}
