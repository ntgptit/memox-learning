import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { deckDisplayName, type Deck } from '@/features/catalogue'
import { useResetOnOpen } from '@/shared/hooks/use-reset-on-open'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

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
    <ResponsiveOverlay open={open} onOpenChange={onOpenChange}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('deck.copy.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('deck.copy.body', { name: deckName })}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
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
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button disabled={pending} onClick={() => onConfirm(target)}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('deck.copy.confirm')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
