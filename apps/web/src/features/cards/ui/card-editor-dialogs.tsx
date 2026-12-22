import { useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useResetOnOpen } from '@/shared/hooks/use-reset-on-open'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ConfirmDialog,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

export type CardEditorDialog = 'move' | 'relearn' | 'delete' | null

export interface CardEditorDialogsProps {
  dialog: CardEditorDialog
  pending: boolean
  onClose: () => void
  moveTargets: readonly { id: string; name: string }[]
  dirty: boolean
  onMove: (deckId: string) => void
  onRelearn: () => void
  onDelete: () => void
  leaving: boolean
  leavingDuplicate: boolean
  onStay: () => void
  onLeave: () => void
}

function MoveCardDialog({ open, onOpenChange, targets, dirty, pending, onMove }: { open: boolean; onOpenChange: (open: boolean) => void; targets: CardEditorDialogsProps['moveTargets']; dirty: boolean; pending: boolean; onMove: (deckId: string) => void }) {
  const t = useT()
  const [target, setTarget] = useState<string | null>(null)
  useResetOnOpen(open, () => setTarget(null))
  const items = [{ value: null, label: t('card.move.placeholder') }, ...targets.map((deck) => ({ value: deck.id, label: deck.name }))]
  return (
    <ResponsiveOverlay open={open} onOpenChange={onOpenChange}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('card.move.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('card.move.hint')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody className="gap-4">
          {targets.length === 0 ? (
            <p className="type-body text-muted-foreground">{t('card.move.none')}</p>
          ) : (
            <Field>
              <FieldLabel htmlFor="card-move-target">{t('card.move.label')}</FieldLabel>
              <Select items={items} value={target} onValueChange={(value: string | null) => setTarget(value)}>
                <SelectTrigger id="card-move-target" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {targets.map((deck) => (
                      <SelectItem key={deck.id} value={deck.id}>
                        {deck.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
          {dirty && targets.length > 0 ? (
            <Alert>
              <AlertDescription>{t('card.move.discardBody')}</AlertDescription>
            </Alert>
          ) : null}
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            {targets.length === 0 ? null : (
              <Button disabled={pending || target === null} onClick={() => target !== null && onMove(target)}>
                {pending ? <Spinner data-icon="inline-start" /> : null}
                {t(dirty ? 'card.move.discardConfirm' : 'card.move.action')}
              </Button>
            )}
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}

export function CardEditorDialogs(props: CardEditorDialogsProps) {
  const t = useT()
  const { dialog, pending, onClose } = props
  const openChange = (open: boolean) => {
    if (!open && !pending) onClose()
  }
  return (
    <>
      <MoveCardDialog open={dialog === 'move'} onOpenChange={openChange} targets={props.moveTargets} dirty={props.dirty} pending={pending} onMove={props.onMove} />
      <ConfirmDialog
        open={dialog === 'relearn'}
        onOpenChange={openChange}
        title={t('card.bulk.relearnTitle', { count: 1 })}
        description={t('card.bulk.relearnBody')}
        confirmLabel={t('card.bulk.relearn')}
        cancelLabel={t('common.cancel')}
        onConfirm={props.onRelearn}
        destructive
        pending={pending}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        onOpenChange={openChange}
        title={t('card.editScreen.deleteTitle')}
        description={t('card.editScreen.deleteBody')}
        confirmLabel={t('card.editScreen.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={props.onDelete}
        destructive
        pending={pending}
      />
      <ConfirmDialog
        open={props.leaving}
        onOpenChange={(open) => {
          if (!open) props.onStay()
        }}
        title={t('card.editScreen.discardTitle')}
        description={t(props.leavingDuplicate ? 'card.editScreen.discardDuplicateBody' : 'card.editScreen.discardBody')}
        confirmLabel={t('card.editScreen.discard')}
        cancelLabel={t('deck.form.keepEditing')}
        onConfirm={props.onLeave}
        destructive
      />
    </>
  )
}
