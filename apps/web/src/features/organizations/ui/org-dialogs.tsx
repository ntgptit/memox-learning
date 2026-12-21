import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

export function SuspendOrgDialog({ open, onOpenChange, name, pending, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; name: string; pending: boolean; onConfirm: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('admin.orgs.suspend.title', { name })}
      description={t('admin.orgs.suspend.body')}
      confirmLabel={t('admin.orgs.suspend.confirm')}
      cancelLabel={t('common.cancel')}
      destructive
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}
