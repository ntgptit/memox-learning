import { PauseIcon, PlayIcon, Volume2Icon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { useCardFontStyle } from '@/shared/hooks/use-card-font'
import { useLanguageName } from '@/features/study'
import { useT } from '@/shared/hooks/use-t'
import type { FlashcardFace } from '@/shared/lib/card-typography'
import { cn } from '@/shared/lib/utils'

export interface AutoPlayCardProps {
  front: FlashcardFace
  back: FlashcardFace
  position: string
  paused: boolean
  stalled: string | null
  onToggle: () => void
}

function Half({ face, word, children }: { face: FlashcardFace; word: boolean; children?: ReactNode }) {
  const style = useCardFontStyle(face.lang)
  const language = useLanguageName(face.lang)
  return (
    <div className={word ? 'relative flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-5 pt-10 pb-5' : 'relative flex min-h-0 flex-1 flex-col items-center justify-center gap-3 border-t-2 border-primary/55 bg-object-stack-front/40 px-5 pt-10 pb-5'}>
      <span className="absolute top-3.5 left-5 text-object-muted-foreground type-label">{language}</span>
      <p lang={face.lang} dir={face.dir} style={style} className={word ? 'text-center break-keep text-object-foreground type-card-word-small large-type:max-md:type-title' : 'text-center break-keep text-object-foreground type-card-meaning'}>
        {face.text}
      </p>
      {children}
    </div>
  )
}

const SLAB = 'absolute inset-0 rounded-4xl shadow-object-back md:rounded-5xl'

export function AutoPlayCard({ front, back, position, paused, stalled, onToggle }: AutoPlayCardProps) {
  const t = useT()
  return (
    <>
      {stalled === null ? null : (
        <p role="alert" className="w-full max-w-155 rounded-2xl border border-destructive/25 bg-destructive-muted px-4 py-3 text-center text-balance text-destructive type-label">
          {stalled}
        </p>
      )}
      <p data-part="focusmain/meta" className="text-muted-foreground type-label">{position}</p>
      <div data-object="" aria-live="polite" onClick={stalled === null ? onToggle : undefined} className={cn('w-full max-w-155 scheme-paper pr-6 pb-8 pl-8 md:pt-2 md:pr-8 md:pb-16 md:pl-11', stalled !== null && 'grayscale')}>
        <div className="relative">
          <span aria-hidden="true" className={cn(SLAB, '-translate-x-2.5 translate-y-4 -rotate-5 bg-object-stack-back md:-translate-x-4.5 md:translate-y-7 md:-rotate-6')} />
          <span aria-hidden="true" className={cn(SLAB, 'translate-x-2 translate-y-2.5 rotate-3 bg-object-stack-front md:translate-x-3.5 md:translate-y-4 md:rotate-3')} />
          <div key={position} data-part="focusmain/split" className="relative flex min-h-80 flex-col overflow-hidden rounded-4xl border border-object-line border-t-object border-b-object-edge bg-object shadow-object stagger-in md:min-h-104 md:rounded-5xl">
            <Half face={front} word>
              {paused || stalled !== null ? null : (
                <p className="flex items-center gap-2 text-link type-label">
                  <span data-playing="" className="relative flex size-8 items-center justify-center rounded-full bg-accent motion-sound-pulse">
                    <Volume2Icon aria-hidden="true" className="size-4" />
                  </span>
                  {t('autoplay.reading')}
                </p>
              )}
            </Half>
            <Half face={back} word={false} />
          </div>
        </div>
      </div>
      {stalled !== null ? null : (
        <div className="flex flex-col items-center gap-3">
          <Button data-part="focusmain/bigplay" size="icon-lg" aria-label={t(paused ? 'autoplay.resume' : 'autoplay.pause')} onClick={onToggle}>
            {paused ? <PlayIcon aria-hidden="true" /> : <PauseIcon aria-hidden="true" />}
          </Button>
          <p data-part="focusmain/meta-2" className="text-muted-foreground type-meta">{t(paused ? 'autoplay.paused' : 'autoplay.playing')}</p>
        </div>
      )}
    </>
  )
}
