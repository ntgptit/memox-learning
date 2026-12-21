import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

export interface CoinPlanDeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  name: string
  pending: boolean
  onConfirm: () => void
}

export function CoinPlanDeleteDialog({ open, onOpenChange, name, pending, onConfirm }: CoinPlanDeleteDialogProps) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.premium.delete.title')}
      description={t('admin.premium.delete.body', { name })}
      confirmLabel={t('admin.premium.delete.confirm')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}
