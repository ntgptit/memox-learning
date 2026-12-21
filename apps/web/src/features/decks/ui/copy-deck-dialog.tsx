import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { deckDisplayName, type Deck } from '@/features/catalogue'
import { useResetOnOpen } from '@/shared/hooks/use-reset-on-open'
import { useT } from '@/shared/hooks/use-t'

export interface CopyDeckDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  deckName: string
  targets: readonly Deck[]
  pending: boolean
  onConfirm: (targetParentId: string | null) => void
}

export function CopyDeckDialog({ open, onOpenChange, deckName, targets, pending, onConfirm }: CopyDeckDialogProps) {
  const t = useT()
  const [target, setTarget] = useState<string | null>(null)
  useResetOnOpen(open, () => setTarget(null))
  const items = [{ value: null, label: t('deck.copy.root') }, ...targets.map((deck) => ({ value: deck.id, label: deckDisplayName(deck) }))]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('deck.copy.title')}</DialogTitle>
          <DialogDescription>{t('deck.copy.body', { name: deckName })}</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="copy-deck-target">{t('deck.copy.target')}</FieldLabel>
          <Select items={items} value={target} onValueChange={(value: string | null) => setTarget(value)}>
            <SelectTrigger id="copy-deck-target" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {items.map((item) => (
                  <SelectItem key={item.value ?? 'root'} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button disabled={pending} onClick={() => onConfirm(target)}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {t('deck.copy.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
