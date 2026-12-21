import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'

import type { DeckStatus } from '../domain/curated-deck'

const VARIANT = { draft: 'secondary', review: 'outline', published: 'success', archived: 'outline' } as const satisfies Record<DeckStatus, string>

export function CuratedStatusBadge({ status }: { status: DeckStatus }) {
  const t = useT()
  return <Badge variant={VARIANT[status]}>{t(`admin.decks.statuses.${status}`)}</Badge>
}
