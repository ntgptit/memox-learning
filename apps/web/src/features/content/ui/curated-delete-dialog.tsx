import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

export function DeleteDialog({ title, body, confirm, pending, onConfirm, onClose }: { title: string; body: string; confirm: string; pending: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT()
  return <ConfirmDialog open onOpenChange={(open) => !open && !pending && onClose()} title={title} description={body} confirmLabel={confirm} cancelLabel={t('common.cancel')} destructive pending={pending} onConfirm={onConfirm} />
}
