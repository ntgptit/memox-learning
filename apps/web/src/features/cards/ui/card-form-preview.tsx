import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { StudyCard, StudyCardFooter, StudyCardHeader, StudyCardReading, StudyCardWord } from '@/shared/ui'

export interface CardFormPreviewProps {
  deckName: string
  firstCode: string
  word: string
  reading: string
  meaning: string
}

export function CardFormPreview({ deckName, firstCode, word, reading, meaning }: CardFormPreviewProps) {
  const t = useT()
  return (
    <aside
      data-part="ftwo/sticky"
      aria-label={t('card.editor.preview')}
      className="flex flex-col rounded-4xl border border-border bg-surface-raised p-5 shadow-popover-elevated max-lg:hidden md:p-6 lg:w-120 lg:shrink-0"
    >
      <div className="flex flex-col gap-4 lg:sticky lg:top-24">
        <p data-part="ftwo/sticky/meta" className="type-label text-muted-foreground">
          {t('card.editor.preview')}
        </p>
        <div className="flex flex-1 items-center justify-center">
          <StudyCard data-part="ftwo/sticky/fc" size="stage">
            <StudyCardHeader>
              <Badge variant="vocab" className="max-w-full min-w-0">
                <span className="truncate">{deckName}</span>
              </Badge>
            </StudyCardHeader>
            <StudyCardWord lang={firstCode}>{word.trim() || t('card.editor.previewEmpty')}</StudyCardWord>
            {reading.trim() === '' ? null : <StudyCardReading lang={firstCode}>{reading}</StudyCardReading>}
            <StudyCardFooter>
              <span className="truncate">{t('card.editor.previewBack', { text: meaning.trim() || t('card.editor.previewEmpty') })}</span>
            </StudyCardFooter>
          </StudyCard>
        </div>
      </div>
    </aside>
  )
}
