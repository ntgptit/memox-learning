import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

export interface CatalogueMediaRuleDeleteDialogProps {
  mimeType: string
  pending: boolean
  onConfirm: () => void
  onClose: () => void
}

export function CatalogueMediaRuleDeleteDialog({ mimeType, pending, onConfirm, onClose }: CatalogueMediaRuleDeleteDialogProps) {
  const t = useT()
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t('admin.catalogue.media.deleteTitle', { mime: mimeType })}
      description={t('admin.catalogue.media.deleteBody')}
      confirmLabel={t('admin.catalogue.media.delete')}
      cancelLabel={t('admin.catalogue.cancel')}
      destructive
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}
