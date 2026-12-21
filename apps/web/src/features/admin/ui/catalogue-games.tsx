import { useT } from '@/shared/hooks/use-t'
import { DataTable, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { CatalogueStudyGame } from '../domain/catalogue'

export interface GameRow {
  game: CatalogueStudyGame
  label: string
}

export function CatalogueGamesTable({ status, onRetry, games }: { status: DataTableStatus; onRetry: () => void; games: readonly GameRow[] }) {
  const t = useT()
  const columns: DataTableColumn<GameRow>[] = [
    { id: 'order', header: t('admin.catalogue.col.order'), cell: ({ game }) => game.sortOrder },
    { id: 'game', header: t('admin.catalogue.col.game'), cell: ({ label }) => <span className="type-item text-foreground">{label}</span> },
    { id: 'code', header: t('admin.catalogue.col.code'), cell: ({ game }) => <span className="text-muted-foreground">{game.code}</span> },
    { id: 'usage', header: t('admin.catalogue.col.usage'), align: 'end', cell: ({ game }) => game.usage },
  ]
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="text-pretty type-meta text-muted-foreground">{t('admin.catalogue.games.hint')}</p>
      <DataTable
        label={t('admin.catalogue.tab.games')}
        density="compact"
        columns={columns}
        rows={games}
        rowKey={({ game }) => String(game.id)}
        phoneRow={({ game, label }) => (
          <div className="flex min-w-0 flex-col gap-1 px-4 py-3.5">
            <span className="text-pretty type-item text-foreground">{`${game.sortOrder}. ${label}`}</span>
            <span className="text-pretty type-meta text-muted-foreground">{`${game.code} · ${t('admin.catalogue.usageCount', { count: game.usage })}`}</span>
          </div>
        )}
        status={status}
        emptyLabel={t('admin.catalogue.empty')}
        errorLabel={t('admin.catalogue.loadFailed')}
        onRetry={onRetry}
      />
    </div>
  )
}
