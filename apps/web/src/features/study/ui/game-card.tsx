import { PencilIcon, Volume2Icon } from 'lucide-react'
import { use, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { CardFontContext, useCardFontStyle } from '@/shared/hooks/use-card-font'
import { useT } from '@/shared/hooks/use-t'
import type { FlashcardFace } from '@/shared/lib/card-typography'
import { cardFontOffsetPx } from '@/shared/lib/card-font'
import { cn } from '@/shared/lib/utils'
import { StudyCard, StudyCardDeck, StudyCardHeader, StudyCardReading, StudyCardWord } from '@/shared/ui'

import { useSpeaking } from './use-speaking'

export interface GameCardProps {
  deckName: string | null
  onSpeak?: (() => void) | undefined
  onEdit?: (() => void) | undefined
  size?: 'session' | 'game'
  stacked?: boolean
  children: ReactNode
}

export function GameCard({ deckName, onSpeak, onEdit, size = 'session', stacked = true, children }: GameCardProps) {
  const t = useT()
  const speaking = useSpeaking()
  return (
    <StudyCard data-part="focusmain/fc" size={size} stacked={stacked}>
      <StudyCardHeader>
        {deckName === null ? <span /> : <StudyCardDeck>{deckName}</StudyCardDeck>}
        <span className="flex shrink-0 items-center gap-2">
          {onEdit === undefined ? null : (
            <Button variant="quiet" size="icon" aria-label={t('study.card.edit')} onClick={onEdit}>
              <PencilIcon aria-hidden="true" />
            </Button>
          )}
          {onSpeak === undefined ? null : (
            <Button variant="secondary" size="icon" aria-label={t('flashcard.speak')} data-playing={speaking ? '' : undefined} className="relative motion-sound-pulse" onClick={onSpeak}>
              <Volume2Icon aria-hidden="true" />
            </Button>
          )}
        </span>
      </StudyCardHeader>
      <div data-slot="game-card-body" className="flex flex-1 flex-col py-2 md:py-4">{children}</div>
    </StudyCard>
  )
}

export function GameCardWord({ face, compact = false, live = false }: { face: FlashcardFace; compact?: boolean; live?: boolean }) {
  const offsetPx = cardFontOffsetPx(use(CardFontContext)(face.lang))
  return (
    <>
      <StudyCardWord aria-live={live ? 'polite' : undefined} lang={face.lang} dir={face.dir} offsetPx={offsetPx} className={compact ? 'mt-1 md:mt-2' : undefined}>
        {face.text}
      </StudyCardWord>
      {face.transcription === undefined ? null : <StudyCardReading lang={face.lang}>{face.transcription}</StudyCardReading>}
    </>
  )
}

export function GameCardMeaning({ face, divided = true }: { face: FlashcardFace; divided?: boolean }) {
  const style = useCardFontStyle(face.lang)
  return (
    <div lang={face.lang} dir={face.dir} style={style} className={cn('last:mb-auto', divided ? 'mt-5 border-t border-dashed border-object-line pt-4 md:mt-6 md:pt-5' : 'mt-4 first:mt-auto')}>
      <p className="break-keep text-object-foreground type-card-meaning">{face.text}</p>
      {face.example === undefined ? null : <p className="mt-2 break-keep text-object-muted-foreground text-scaled-base">{face.example}</p>}
    </div>
  )
}

