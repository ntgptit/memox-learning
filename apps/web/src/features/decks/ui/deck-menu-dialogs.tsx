import type { Deck } from '@/features/catalogue'
import type { ExportColumn } from '@/features/import'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import type { DeckMenuDialog } from '../screens/use-deck-menu-dialogs'

import { CopyDeckDialog } from './copy-deck-dialog'
import { ExportCsvDialog } from './export-csv-dialog'

export interface DeckMenuDialogsProps {
  dialog: DeckMenuDialog
  pending: boolean
  deckName: string
  copyTargets: readonly Deck[]
  onClose: () => void
  onConfirmDelete: () => void
  onConfirmReset: () => void
  onConfirmRelearn: () => void
  onConfirmCopy: (targetParentId: string | null) => void
  onConfirmExport: (columns: readonly ExportColumn[]) => void
}

export function DeckMenuDialogs(props: DeckMenuDialogsProps) {
  const t = useT()
  const { dialog, pending, deckName, onClose } = props
  const openChange = (open: boolean) => {
    if (!open && !pending) onClose()
  }
  return (
    <>
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        onOpenChange={openChange}
        title={t('deck.manage.deleteTitle')}
        description={dialog?.kind === 'delete' ? t('deck.manage.deleteBody', { name: deckName, subDecks: dialog.deckCount - 1, cards: dialog.cardCount }) : ''}
        confirmLabel={t('deck.select.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={props.onConfirmDelete}
        destructive
        pending={pending}
      />
      <ConfirmDialog
        open={dialog?.kind === 'reset'}
        onOpenChange={openChange}
        title={t('deck.manage.resetTitle')}
        description={t('deck.manage.resetBody', { name: deckName })}
        confirmLabel={t('deck.manage.reset')}
        cancelLabel={t('common.cancel')}
        onConfirm={props.onConfirmReset}
        destructive
        pending={pending}
      />
      <ConfirmDialog
        open={dialog?.kind === 'relearn'}
        onOpenChange={openChange}
        title={t('deck.relearn.title')}
        description={dialog?.kind === 'relearn' ? t('deck.relearn.body', { name: deckName, count: dialog.count }) : ''}
        confirmLabel={t('deck.select.relearn')}
        cancelLabel={t('common.cancel')}
        onConfirm={props.onConfirmRelearn}
        destructive
        pending={pending}
      />
      <CopyDeckDialog open={dialog?.kind === 'copy'} onOpenChange={openChange} deckName={deckName} targets={props.copyTargets} pending={pending} onConfirm={props.onConfirmCopy} />
      <ExportCsvDialog open={dialog?.kind === 'export'} onOpenChange={openChange} pending={pending} onConfirm={props.onConfirmExport} />
    </>
  )
}
