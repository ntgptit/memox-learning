import type { Deck } from '@/features/catalogue'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'

import { isFolderNode, type DeckNode } from '../domain/deck-list-model'
import type { DeckOperations } from '../hooks/use-deck-operations'
import { DeckActionsMenu } from '../ui/deck-actions-menu'
import { DeckMenuDialogs } from '../ui/deck-menu-dialogs'

import { useDeckMenuDialogs } from './use-deck-menu-dialogs'

export interface DeckTileMenuProps {
  database: LocalDatabase | null
  deck: DeckNode
  operations: DeckOperations
  copyTargets: readonly Deck[]
  languageNames: { first: string; second: string }
}

export function DeckTileMenu({ database, deck, operations, copyTargets, languageNames }: DeckTileMenuProps) {
  const dialogs = useDeckMenuDialogs({ database, deckId: deck.id, deckName: deck.name, operations, languageNames, onDeleted: () => undefined })
  return (
    <>
      <DeckActionsMenu
        placement="tile"
        step={deck.action === null ? undefined : { action: deck.action, dueCount: deck.dueCount, newCount: deck.newCount }}
        deckId={deck.id}
        deckName={deck.name}
        pair={deck.pairLabel}
        illustrationKey={deck.illustrationKey}
        cardCount={deck.cardCount}
        isFolder={isFolderNode(deck)}
        newCount={deck.newCount}
        learningCount={deck.learningCount}
        playableCount={deck.playableCount}
        primaryLearns={false}
        hasOwnCards={deck.hasOwnCards}
        hidden={deck.hidden}
        onCopy={dialogs.openCopy}
        onExportCsv={dialogs.openExport}
        onExportExcel={() => operations.exportExcel(deck.id)}
        onToggleHidden={() => operations.setHidden(deck.id, !deck.hidden)}
        onRelearn={dialogs.askRelearn}
        onReset={dialogs.askReset}
        onDelete={dialogs.askDelete}
      />
      <DeckMenuDialogs {...dialogs.view} copyTargets={copyTargets} />
    </>
  )
}
