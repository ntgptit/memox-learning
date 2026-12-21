import { BookmarkPlusIcon, CheckIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'

import type { ReaderTerm } from '../screens/reader-model'

export interface TermSaving {
  saved: boolean
  deckName: string
  shortcut: boolean
  onSave: () => void
  onChooseDeck: () => void
}

export interface TermPlace {
  number: number
  onGo: () => void
}

export interface TermCardProps {
  term: ReaderTerm
  lang: string
  saving: TermSaving | null
  place?: TermPlace
}

export function ShortcutKey({ children }: { children: string }) {
  return <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-sm border border-border bg-muted px-1.5 font-sans text-muted-foreground type-label">{children}</kbd>
}

function SaveRow({ saving }: { saving: TermSaving }) {
  const t = useT()
  return (
    <div className="flex flex-col items-start gap-2 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={saving.saved ? 'quiet' : 'secondary'} size="sm" disabled={saving.saved} focusableWhenDisabled onClick={saving.onSave}>
          {saving.saved ? <CheckIcon data-icon="inline-start" aria-hidden="true" /> : <BookmarkPlusIcon data-icon="inline-start" aria-hidden="true" />}
          {t(saving.saved ? 'story.words.saved' : 'story.words.save')}
        </Button>
        {saving.shortcut && !saving.saved ? (
          <p className="flex items-center gap-1.5 text-muted-foreground type-meta">
            <ShortcutKey>S</ShortcutKey>
            {t('story.reader.saveShortcut')}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col items-start">
        <p className="text-muted-foreground type-meta">{t('story.words.savedIn', { deck: saving.deckName })}</p>
        <Button variant="link" size="sm" className="-ml-4" onClick={saving.onChooseDeck}>{t('story.words.chooseDeck')}</Button>
      </div>
    </div>
  )
}

function Context({ term, lang, place }: { term: ReaderTerm; lang: string | undefined; place?: TermPlace }) {
  const t = useT()
  return (
    <section className="flex flex-col items-start gap-1.5 border-t border-border pt-3">
      <p className="text-muted-foreground type-label">{t('story.term.sentence')}</p>
      <p lang={lang} className="break-keep text-foreground type-body">
        {term.context.before}
        <mark className="rounded-sm bg-rail-fill-story/15 px-0.5 text-inherit">{term.written}</mark>
        {term.context.after}
      </p>
      {place === undefined ? null : (
        <Button variant="link" size="sm" className="-ml-4" onClick={place.onGo}>
          {t('story.reader.goToParagraph', { number: place.number })}
        </Button>
      )}
    </section>
  )
}

export function TermCard({ term, lang, saving, place }: TermCardProps) {
  const reading = [term.transcription, term.partOfSpeech].filter((part): part is string => part !== null && part !== '').join(' · ')
  const textLang = lang === '' ? undefined : lang
  return (
    <div data-slot="term-card" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p lang={textLang} className="break-keep type-title text-foreground">
          {term.word}
        </p>
        {reading === '' ? null : <p className="text-muted-foreground type-meta">{reading}</p>}
      </div>
      {term.meaning === null ? null : <p className="type-item text-foreground">{term.meaning}</p>}
      <Context term={term} lang={textLang} place={place} />
      {saving === null || term.storyWord === null ? null : <SaveRow saving={saving} />}
    </div>
  )
}
