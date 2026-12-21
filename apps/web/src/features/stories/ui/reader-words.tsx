import { CheckIcon, PlusIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import type { ChapterTerm, ReaderTerm } from '../screens/reader-model'

export interface ReaderWordsProps {
  items: readonly ChapterTerm[]
  lang: string
  canSave: boolean
  isSaved: (key: string) => boolean
  onPick: (term: ReaderTerm) => void
  onSave: (term: ReaderTerm) => void
}

export function ReaderWords({ items, lang, canSave, isSaved, onPick, onSave }: ReaderWordsProps) {
  const t = useT()
  if (items.length === 0) return <p className="py-4 text-muted-foreground type-body">{t('story.words.chapterEmpty')}</p>
  const savedOf = (term: ReaderTerm) => term.storyWord !== null && isSaved(term.storyWord.key)
  const saved = items.filter((item) => savedOf(item.term)).length
  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground type-meta">{t('story.words.chapterSummary', { count: items.length, saved })}</p>
      <ul aria-label={t('story.reader.tab.words')} className="flex flex-col">
        {items.map(({ term, number }) => {
          const wordSaved = savedOf(term)
          return (
            <li key={term.id} className="flex items-center gap-2 border-b border-border last:border-b-0">
              <Button variant="row" size="row" className="min-w-0 flex-1 flex-col items-start gap-0.5 px-1" onClick={() => onPick(term)}>
                <span lang={lang === '' ? undefined : lang} className={cn('break-keep type-item text-foreground', wordSaved && 'rounded-sm bg-accent px-1')}>
                  {term.word}
                </span>
                <span className="text-muted-foreground type-meta">{[term.meaning, t('story.words.inParagraph', { number })].filter((part) => part !== null).join(' · ')}</span>
              </Button>
              {canSave ? (
                <Button
                  variant={wordSaved ? 'quiet' : 'ghost'}
                  size="icon-sm"
                  disabled={wordSaved}
                  focusableWhenDisabled
                  aria-label={t(wordSaved ? 'story.words.savedWord' : 'story.words.saveWord', { word: term.word })}
                  onClick={() => onSave(term)}
                >
                  {wordSaved ? <CheckIcon aria-hidden="true" /> : <PlusIcon aria-hidden="true" />}
                </Button>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
