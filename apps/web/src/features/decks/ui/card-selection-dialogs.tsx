import type { Deck } from '@/features/catalogue'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import { CardTransferDialog } from './card-transfer-dialog'

export interface CardSelectionDialogsProps {
  confirm: 'relearn' | 'delete' | null
  transfer: 'move' | 'copy' | null
  count: number
  targets: readonly Deck[]
  busy: boolean
  onClose: () => void
  onConfirmRelearn: () => void
  onConfirmDelete: () => void
  onConfirmTransfer: (targetDeckId: string) => void
}

export function CardSelectionDialogs({ confirm, transfer, count, targets, busy, onClose, onConfirmRelearn, onConfirmDelete, onConfirmTransfer }: CardSelectionDialogsProps) {
  const t = useT()
  const openChange = (open: boolean) => {
    if (!open && !busy) onClose()
  }
  return (
    <>
      <ConfirmDialog
        open={confirm === 'delete'}
        onOpenChange={openChange}
        title={t('card.bulk.deleteTitle')}
        description={t('card.bulk.deleteBody', { count })}
        confirmLabel={t('card.bulk.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={onConfirmDelete}
        destructive
        pending={busy}
      />
      <ConfirmDialog
        open={confirm === 'relearn'}
        onOpenChange={openChange}
        title={t('card.bulk.relearnTitle', { count })}
        description={t('card.bulk.relearnBody')}
        confirmLabel={t('card.bulk.relearn')}
        cancelLabel={t('common.cancel')}
        onConfirm={onConfirmRelearn}
        destructive
        pending={busy}
      />
      <CardTransferDialog kind={transfer} count={count} targets={targets} pending={busy} onOpenChange={openChange} onConfirm={onConfirmTransfer} />
    </>
  )
}
