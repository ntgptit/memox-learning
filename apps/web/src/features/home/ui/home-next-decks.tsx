import { Progress } from '@/components/ui/progress'
import { useT } from '@/shared/hooks/use-t'

import type { HomeDeckWork } from '../domain/home-plan'

export function HomeNextDecks({ kind, decks }: { kind: 'review' | 'learn'; decks: readonly HomeDeckWork[] }) {
  const t = useT()
  if (decks.length === 0) return null
  const ranked = decks.length > 1
  const largest = Math.max(...decks.map((deck) => deck.count))
  return (
    <ul aria-label={t(`home.next.${kind}.decks`)} className="flex max-w-md flex-col gap-2">
      {decks.map((deck) => (
        <li key={deck.id} data-slot="next-deck-row" className="flex items-center gap-3 type-meta">
          <span data-free-name="" className="min-w-0 flex-1 truncate text-muted-foreground">
            {deck.name}
          </span>
          {ranked ? (
            <>
              <Progress aria-hidden="true" size="sm" value={largest === 0 ? 0 : Math.round((100 * deck.count) / largest)} className="w-16 shrink-0 md:w-40" />
              <span aria-hidden="true" className="w-8 shrink-0 text-end tabular-nums md:w-10">
                {deck.count}
              </span>
            </>
          ) : null}
          <span className="sr-only">{t(`home.next.${kind}.deckCount`, { count: deck.count })}</span>
        </li>
      ))}
    </ul>
  )
}
