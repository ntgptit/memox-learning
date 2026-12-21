import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

export interface DeckFormDialogsProps {
  leaving: boolean
  onStay: () => void
  onLeave: () => void
  languageChange: boolean
  onLanguageChangeCancel: () => void
  onLanguageChangeConfirm: () => void
}

export function DeckFormDialogs({ leaving, onStay, onLeave, languageChange, onLanguageChangeCancel, onLanguageChangeConfirm }: DeckFormDialogsProps) {
  const t = useT()
  return (
    <>
      <ConfirmDialog
        open={leaving}
        onOpenChange={(open) => {
          if (!open) onStay()
        }}
        title={t('deck.form.discardTitle')}
        description={t('deck.form.discardBody')}
        confirmLabel={t('deck.form.discard')}
        cancelLabel={t('deck.form.keepEditing')}
        onConfirm={onLeave}
        destructive
      />
      <ConfirmDialog
        open={languageChange}
        onOpenChange={(open) => {
          if (!open) onLanguageChangeCancel()
        }}
        title={t('deck.edit.languageChangeTitle')}
        description={t('deck.edit.languageChangeBody')}
        confirmLabel={t('deck.edit.languageChangeConfirm')}
        cancelLabel={t('common.cancel')}
        onConfirm={onLanguageChangeConfirm}
      />
    </>
  )
}
