import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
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

export interface CardTransferDialogProps {
  kind: 'move' | 'copy' | null
  count: number
  targets: readonly Deck[]
  pending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (targetDeckId: string) => void
}

export function CardTransferDialog({ kind, count, targets, pending, onOpenChange, onConfirm }: CardTransferDialogProps) {
  const t = useT()
  const open = kind !== null
  const [target, setTarget] = useState<string | null>(null)
  useResetOnOpen(open, () => setTarget(null))
  const copy = kind === 'copy'
  const items = targets.map((deck) => ({ value: deck.id, label: deckDisplayName(deck) }))
  const labels = [{ value: null, label: t('card.move.placeholder') }, ...items]
  return (
    <ResponsiveOverlay open={open} onOpenChange={onOpenChange}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t(copy ? 'card.bulk.copyTitle' : 'card.bulk.moveTitle', { count })}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t(copy ? 'card.bulk.copyBody' : 'card.bulk.moveBody')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <Field data-disabled={items.length === 0 || undefined}>
            <FieldLabel htmlFor="card-transfer-target">{t('card.bulk.target')}</FieldLabel>
            <Select items={labels} value={target} onValueChange={(value: string | null) => setTarget(value)} disabled={items.length === 0}>
              <SelectTrigger id="card-transfer-target" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {items.length === 0 ? <FieldDescription>{t('card.move.none')}</FieldDescription> : null}
          </Field>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button disabled={pending || target === null} onClick={() => target !== null && onConfirm(target)}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t(copy ? 'card.bulk.copy' : 'card.bulk.move')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
