import { ChevronRightIcon, SearchIcon, SearchXIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { matchRanges } from '@/features/catalogue'
import { useT } from '@/shared/hooks/use-t'
import { leadingSyllable } from '@/shared/lib/leading-syllable'
import { MASTERY_LEVEL_STEPS, masteryLevel } from '@/shared/lib/mastery-level'
import { cn } from '@/shared/lib/utils'
import { AppLink, DeckCoverThumb } from '@/shared/ui'

import type { SearchDeckRow, SearchRow } from '../screens/search-model'

import { DECK_BENTO_CARD, DECK_BENTO_LIST } from './deck-blocks'

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)

export type SearchResults =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; decks?: readonly SearchDeckRow[]; moreDecks?: boolean; rows: readonly SearchRow[]; more: boolean }

function Marked({ text, query }: { text: string; query: string }) {
  const ranges = matchRanges(text, query)
  if (ranges.length === 0) return text
  const parts: ReactNode[] = []
  let at = 0
  for (const range of ranges) {
    if (range.start > at) parts.push(text.slice(at, range.start))
    parts.push(
      <mark key={range.start} className="rounded-sm bg-accent text-accent-foreground">
        {text.slice(range.start, range.end)}
      </mark>,
    )
    at = range.end
  }
  if (at < text.length) parts.push(text.slice(at))
  return parts
}

function SearchMastery({ steps, label, caption }: { steps: number; label: string; caption: string }) {
  const filled = Math.min(MASTERY_LEVEL_STEPS, Math.max(0, Math.floor(steps)))
  return (
    <span className="inline-flex shrink-0 flex-col items-center gap-1">
      <span role="img" aria-label={label} className="inline-flex h-1.5 w-9 shrink-0 gap-0.5">
        {Array.from({ length: MASTERY_LEVEL_STEPS }, (_, index) => (
          <span
            key={index}
            data-filled={index < filled ? '' : undefined}
            className={cn('h-full flex-1 rounded-sm', index < filled ? 'bg-rail-fill' : 'border border-subtle-foreground bg-rail')}
          />
        ))}
      </span>
      <span aria-hidden="true" className="type-meta whitespace-nowrap text-muted-foreground tabular-nums">
        {caption}
      </span>
    </span>
  )
}

function DeckResultRow({ deck, query }: { deck: SearchDeckRow; query: string }) {
  const t = useT()
  const meta =
    deck.pairLabel === ''
      ? t('deck.home.cards', { count: deck.cardCount })
      : t('deck.home.detail.meta', { pair: deck.pairLabel, count: deck.cardCount })
  return (
    <li className="min-w-0">
      <AppLink
        to="/decks/$deckId"
        params={{ deckId: deck.id }}
        className="flex min-h-18 min-w-0 items-center gap-4 px-4 py-3 motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:bg-secondary/60 md:px-6"
      >
        <DeckCoverThumb kind={deck.isFolder ? 'folder' : 'deck'} cardCount={deck.cardCount} illustration={{ key: deck.illustrationKey, seed: deck.id }} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate type-item text-foreground">
            <Marked text={deck.name} query={query} />
          </span>
          <span className="truncate type-meta text-muted-foreground">{meta}</span>
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </AppLink>
    </li>
  )
}

function ResultRow({ row, query, part }: { row: SearchRow; query: string; part: string }) {
  const t = useT()
  const steps = masteryLevel(row.masteryPercent).steps
  const meta = t('search.rowMeta', { meaning: row.meaning, deck: row.deckName })
  return (
    <li className="min-w-0">
      <AppLink
        to="/decks/$deckId/cards/$cardId"
        params={{ deckId: row.deckId, cardId: row.id }}
        data-part={part}
        className="flex min-h-16 min-w-0 items-center gap-4 px-4 py-3 motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:bg-secondary/60 md:px-6"
      >
        <span data-part={`${part}/rlead`} className="shrink-0">
          <span aria-hidden="true" lang={row.lang} data-part={`${part}/rlead/syl`} className="grid size-11 place-items-center rounded-xl bg-pillar-vocab type-item break-keep text-pillar-vocab-foreground">
            {leadingSyllable(row.word)}
          </span>
        </span>
        <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span data-part={`${part}/rb/tt`} lang={row.lang} className="break-keep type-item text-foreground">
            <Marked text={row.word} query={query} />
          </span>
          <span data-part={`${part}/rb/st`} className="text-balance type-meta text-muted-foreground">
            <Marked text={meta} query={query} />
          </span>
        </span>
        <span data-part={`${part}/end`} className="shrink-0">
          <span data-part={`${part}/end/mcap`} className="inline-flex">
            <SearchMastery steps={steps} label={t('card.list.mastery', { steps })} caption={t('stats.mastery.row', { steps })} />
          </span>
        </span>
      </AppLink>
    </li>
  )
}

export function SearchResultsPanel({ results, query }: { results: SearchResults; query: string }) {
  const t = useT()
  if (results.status === 'idle') {
    return (
      <div className="relative mx-auto flex w-full max-w-240 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        <div className={DECK_BENTO_CARD}>
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t('search.idleTitle')}</EmptyTitle>
              <EmptyDescription>{t('search.tip.offline.body')}</EmptyDescription>
            </EmptyHeader>
            <ul className="flex w-full max-w-md flex-col divide-y divide-border border-t border-border text-left">
              {(['sides', 'accents'] as const).map((tip) => (
                <li key={tip} className="flex flex-col gap-0.5 py-3">
                  <span className="type-label text-foreground">{t(`search.tip.${tip}.title`)}</span>
                  <span className="type-meta text-muted-foreground">{t(`search.tip.${tip}.body`)}</span>
                </li>
              ))}
            </ul>
          </Empty>
        </div>
      </div>
    )
  }
  if (results.status === 'loading') {
    return (
      <div className="relative mx-auto flex w-full max-w-240 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        <div aria-busy="true" className={cn(DECK_BENTO_CARD, 'flex flex-col gap-3')}>
          <p role="status" className="sr-only type-meta">
            {t('common.loading')}
          </p>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-18" />
          <Skeleton className="h-18" />
        </div>
      </div>
    )
  }
  if (results.status === 'error') {
    return (
      <div className="relative mx-auto flex w-full max-w-240 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        <div className={DECK_BENTO_CARD}>
          <Alert variant="destructive">
            <AlertDescription>{t('search.failed')}</AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }
  const decks = results.decks ?? []
  if (decks.length === 0 && results.rows.length === 0) {
    return (
      <div className="relative mx-auto flex w-full max-w-240 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        <div className={DECK_BENTO_CARD}>
          <Empty>
            <EmptyHeader role="status">
              <EmptyMedia variant="icon">
                <SearchXIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t('search.noneTitle')}</EmptyTitle>
              <EmptyDescription>{t('search.noneBody', { query })}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      </div>
    )
  }
  const statusText =
    decks.length > 0 && results.rows.length > 0
      ? t('search.statusBoth', { decks: decks.length, cards: results.rows.length })
      : decks.length > 0
        ? t('search.decksTitle', { count: decks.length })
        : t('search.countTitle', { count: results.rows.length })
  return (
    <div className="relative mx-auto flex w-full max-w-240 flex-col gap-8 px-4 pt-6 md:gap-10 md:px-6 md:pt-8">
      <p role="status" className="sr-only type-meta">
        {statusText}
      </p>
      {decks.length === 0 ? null : (
        <section aria-labelledby="search-decks-count" className="flex flex-col gap-4">
          <h2 id="search-decks-count" className="type-heading text-foreground">
            {t('search.decksTitle', { count: decks.length })}
          </h2>
          <ul aria-label={t('search.decksList')} className={cn(DECK_BENTO_LIST, 'divide-y divide-border')}>
            {decks.map((deck) => (
              <DeckResultRow key={deck.id} deck={deck} query={query} />
            ))}
          </ul>
          {results.moreDecks ? <p className="type-meta text-muted-foreground">{t('search.tooManyDecks', { count: decks.length })}</p> : null}
        </section>
      )}
      {results.rows.length === 0 ? null : (
        <section aria-labelledby="search-count" data-part="sec" className="flex flex-col gap-4">
          <div data-part="sec/sh">
            <h2 id="search-count" data-part="sec/sh/h2" className="type-heading text-foreground">
              {t('search.countTitle', { count: results.rows.length })}
            </h2>
          </div>
          <ul data-part="sec/rows" aria-label={t('search.results')} className={cn(DECK_BENTO_LIST, 'divide-y divide-border')}>
            {results.rows.map((row, index) => (
              <ResultRow key={row.id} row={row} query={query} part={`sec/rows/${nth('row', index)}`} />
            ))}
          </ul>
          {results.more ? <p className="type-meta text-muted-foreground">{t('search.tooMany', { count: results.rows.length })}</p> : null}
        </section>
      )}
    </div>
  )
}
