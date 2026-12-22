import { ChevronRightIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, SectionSurface } from '@/shared/ui'

import type { CuratedDeckDetail } from '../data/curated-decks-admin'
import { deckTitle } from '../domain/curated-deck'
import type { TreeNode } from '../domain/curated-tree'

export interface CuratedDeckFacts {
  languages: string
  source: string
  tags: readonly string[]
}

export function CuratedDeckFactsList({ deck, facts }: { deck: CuratedDeckDetail; facts: CuratedDeckFacts }) {
  const t = useT()
  const { formatDate } = useIntl()
  const items = [
    { label: t('admin.decks.versionHeading'), value: String(deck.version) },
    { label: t('admin.decks.languages'), value: facts.languages === '' ? '—' : facts.languages },
    { label: t('admin.decks.source'), value: facts.source === '' ? '—' : facts.source },
    { label: t('admin.decks.updatedHeading'), value: formatDate(deck.updatedAt, { day: 'numeric', month: 'numeric', year: 'numeric' }) },
  ]
  return (
    <SectionSurface as="section" radius="lg" aria-labelledby="curated-facts" className="flex min-w-0 flex-col gap-4 p-5">
      <h2 id="curated-facts" className="type-heading text-foreground">
        {t('admin.decks.summary')}
      </h2>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-1">
        {items.map((item) => (
          <div key={item.label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="type-meta text-muted-foreground">{item.label}</dt>
            <dd className="min-w-0 text-pretty break-words type-body text-foreground">{item.value}</dd>
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 xl:col-span-1">
          <dt className="type-meta text-muted-foreground">{t('admin.decks.tags')}</dt>
          <dd className="flex flex-wrap gap-2">
            {facts.tags.length === 0 ? <span className="type-body text-muted-foreground">{t('admin.decks.noTags')}</span> : facts.tags.map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
          </dd>
        </div>
      </dl>
      {deck.description.trim() === '' ? null : <p className="text-pretty break-words type-body text-muted-foreground">{deck.description}</p>}
    </SectionSurface>
  )
}

export function CuratedSubDecks({ node }: { node: TreeNode }) {
  const t = useT()
  if (node.children.length === 0) return null
  return (
    <section aria-labelledby="curated-subdecks" className="flex min-w-0 flex-col gap-4">
      <h2 id="curated-subdecks" className="type-heading text-foreground">
        {t('admin.decks.subDecks', { count: node.children.length })}
      </h2>
      <SectionSurface density="flush" radius="lg" className="overflow-hidden">
        <ul aria-labelledby="curated-subdecks" className="flex flex-col divide-y divide-border">
          {node.children.map((child) => (
            <li key={child.deck.id} className="min-w-0">
              <AppLink to="/admin/content/decks/$deckId" params={{ deckId: child.deck.id }} className="flex min-w-0 items-center gap-3 px-4 py-3 motion-safe:transition-colors hover:bg-chip md:px-5">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span data-free-name="" className="text-pretty type-item text-foreground">{deckTitle(child.deck)}</span>
                  <span className="type-meta text-muted-foreground">
                    {[t('admin.decks.cardCount', { count: child.cardTotal }), ...(child.subDeckTotal > 0 ? [t('admin.decks.subDeckCount', { count: child.subDeckTotal })] : [])].join(' · ')}
                  </span>
                </span>
                <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
              </AppLink>
            </li>
          ))}
        </ul>
      </SectionSurface>
    </section>
  )
}
