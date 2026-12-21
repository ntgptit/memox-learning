import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'

import type { StoryStatus } from '../domain/story-editing'

const VARIANT = { draft: 'secondary', published: 'success', hidden: 'outline' } as const satisfies Record<StoryStatus, string>

export function StoryStatusBadge({ status }: { status: StoryStatus }) {
  const t = useT()
  return <Badge variant={VARIANT[status]}>{t(`admin.stories.status.${status}`)}</Badge>
}
