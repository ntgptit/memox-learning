import { ChevronRightIcon, KeyboardIcon, Link2Icon, ListIcon, RefreshCwIcon, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { ReviewGameKind } from '@/features/srs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import type { MessageId } from '@/l10n/messages'

const TILE = 'bg-pillar-vocab text-pillar-vocab-foreground'
const GAMES: readonly { game: ReviewGameKind; icon: LucideIcon; name: MessageId; body: MessageId }[] = [
  { game: 'recall', icon: RefreshCwIcon, name: 'study.step.recall', body: 'review.game.recall' },
  { game: 'guess', icon: ListIcon, name: 'study.step.guess', body: 'review.game.guess' },
  { game: 'match', icon: Link2Icon, name: 'study.step.match', body: 'review.game.match' },
  { game: 'fill', icon: KeyboardIcon, name: 'study.step.fill', body: 'review.game.fill' },
]

export interface ReviewGamePickerProps {
  count: number
  lastGame: ReviewGameKind | null
  onStart: (game: ReviewGameKind) => void
}

export function ReviewGamePicker({ count, lastGame, onStart }: ReviewGamePickerProps) {
  const t = useT()
  const [chosen, setChosen] = useState<ReviewGameKind>(lastGame ?? 'recall')
  const chosenName = t(GAMES.find((item) => item.game === chosen)?.name ?? 'study.step.recall')
  return (
    <section aria-labelledby="review-picker-title" className="flex w-full max-w-190 flex-col items-center gap-6 md:gap-7">
      <div className="flex flex-col gap-2 text-center">
        <h2 id="review-picker-title" data-part="focusmain/h1" className="type-title large-type:max-md:type-heading">
          {t('review.picker.title', { count })}
        </h2>
        <p data-part="focusmain/lead" className="text-muted-foreground type-lead">{t('review.picker.body')}</p>
      </div>
      <ToggleGroup
        value={[chosen]}
        onValueChange={(value) => {
          const next = value[0] as ReviewGameKind | undefined
          if (next !== undefined) setChosen(next)
        }}
        aria-labelledby="review-picker-title"
        data-part="focusmain/game"
        variant="option"
        size="option"
        spacing={4}
        className="grid w-full grid-cols-1 items-stretch md:grid-cols-2"
      >
        {GAMES.map(({ game, icon: Icon, name, body }, index) => (
          <div key={game} className="flex rounded-box shadow-card-rest hover:shadow-card-hover motion-card-lift">
            <ToggleGroupItem value={game} data-part={index === 0 ? 'focusmain/game/gt' : `focusmain/game/gt-${index + 1}`}>
              <span aria-hidden="true" className={cn('flex size-12 shrink-0 items-center justify-center rounded-xl md:size-13', TILE)}>
                <Icon className="size-6" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1 text-left">
                <span className="flex min-h-7 flex-wrap items-center gap-2">
                  <span className="text-foreground type-item">{t(name)}</span>
                  {game === lastGame ? <Badge variant="secondary">{t('review.game.last')}</Badge> : null}
                </span>
                <span className="text-muted-foreground type-meta">{t(body)}</span>
              </span>
            </ToggleGroupItem>
          </div>
        ))}
      </ToggleGroup>
      <Button data-part="focusmain/btn" size="lg" onClick={() => onStart(chosen)}>
        {t('review.picker.start', { game: chosenName })}
        <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
      </Button>
    </section>
  )
}
