import { ArrowRightLeftIcon, CopyIcon, EyeIcon, EyeOffIcon, Trash2Icon, UndoIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'

import { SelectionBar } from './selection-bar'

export interface CardListSelection {
  active: boolean
  selected: ReadonlySet<string>
  count: number
  allSelected: boolean
  busy: boolean
  onStart: (cardId?: string) => void
  onToggle: (cardId: string) => void
  onDone: () => void
  onSelectAll: () => void
  onClear: () => void
  onMove: () => void
  onCopy: () => void
  onHide: () => void
  onShow: () => void
  onRelearn: () => void
  onDelete: () => void
}

export function CardSelectionBar({ selection }: { selection: CardListSelection }) {
  const t = useT()
  const none = selection.count === 0 || selection.busy
  return (
    <SelectionBar
      label={t('card.bulk.label')}
      countText={t('card.bulk.selected', { count: selection.count })}
      allSelected={selection.allSelected}
      onDone={selection.onDone}
      onSelectAll={selection.onSelectAll}
      onClear={selection.onClear}
      actions={
        <>
          <Button variant="outline" size="sm" disabled={none} onClick={selection.onMove}>
            <ArrowRightLeftIcon data-icon="inline-start" aria-hidden="true" />
            {t('card.bulk.move')}
          </Button>
          <Button variant="outline" size="sm" disabled={none} onClick={selection.onCopy}>
            <CopyIcon data-icon="inline-start" aria-hidden="true" />
            {t('card.bulk.copy')}
          </Button>
        </>
      }
      moreTitle={t('card.bulk.menuTitle')}
      more={
        <>
          <DropdownMenuItem disabled={none} onClick={selection.onHide}>
            <EyeOffIcon aria-hidden="true" />
            {t('card.bulk.hide')}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={none} onClick={selection.onShow}>
            <EyeIcon aria-hidden="true" />
            {t('card.bulk.show')}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={none} onClick={selection.onRelearn}>
            <UndoIcon aria-hidden="true" />
            {t('card.bulk.relearn')}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" disabled={none} onClick={selection.onDelete}>
            <Trash2Icon aria-hidden="true" />
            {t('card.bulk.delete')}
          </DropdownMenuItem>
        </>
      }
    />
  )
}
