import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

export interface DeckSelectionDialogsProps {
  confirm: 'relearn' | 'delete' | null
  count: number
  deleteImpact: { deckCount: number; cardCount: number } | null
  busy: boolean
  onClose: () => void
  onConfirmRelearn: () => void
  onConfirmDelete: () => void
}

export function DeckSelectionDialogs({ confirm, count, deleteImpact, busy, onClose, onConfirmRelearn, onConfirmDelete }: DeckSelectionDialogsProps) {
  const t = useT()
  const openChange = (open: boolean) => {
    if (!open && !busy) onClose()
  }
  return (
    <>
      <ConfirmDialog
        open={confirm === 'delete'}
        onOpenChange={openChange}
        title={t('deck.select.deleteTitle', { count })}
        description={t('deck.select.deleteBody', { decks: deleteImpact?.deckCount ?? count, cards: deleteImpact?.cardCount ?? 0 })}
        confirmLabel={t('deck.select.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={onConfirmDelete}
        destructive
        pending={busy}
      />
      <ConfirmDialog
        open={confirm === 'relearn'}
        onOpenChange={openChange}
        title={t('deck.select.relearnTitle', { count })}
        description={t('deck.select.relearnBody')}
        confirmLabel={t('deck.select.relearn')}
        cancelLabel={t('common.cancel')}
        onConfirm={onConfirmRelearn}
        destructive
        pending={busy}
      />
    </>
  )
}
