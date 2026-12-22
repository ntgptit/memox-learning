import { ArrowLeftIcon, EllipsisIcon, RotateCcwIcon, SendIcon, WifiOffIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import type { MessageId } from '@/l10n/messages'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  AdminPageShell,
  AppLink,
  SectionSurface,
  StudyCard,
  StudyCardDeck,
  StudyCardFooter,
  StudyCardHeader,
  StudyCardReading,
  StudyCardWord,
} from '@/shared/ui'

import type { CuratedCard, CuratedDeckDetail } from '../data/curated-decks-admin'
import { canTakeStep, deckTitle, statusSteps, type DeckStatus } from '../domain/curated-deck'
import type { TreeNode, TreeNodeData } from '../domain/curated-tree'

import { CuratedCardList } from './curated-card-list'
import { CuratedDeckFactsList, CuratedSubDecks, type CuratedDeckFacts } from './curated-deck-aside'
import { CuratedStatusBadge } from './curated-status-badge'

export interface CuratedDeckViewProps {
  status: 'loading' | 'error' | 'offline' | 'notFound' | 'ready'
  deck: CuratedDeckDetail | null
  node: TreeNode | null
  parent: TreeNodeData | null
  root: TreeNodeData | null
  facts: CuratedDeckFacts
  isAdmin: boolean
  busy: boolean
  onRetry: () => void
  onStep: (to: DeckStatus) => void
  onEdit: () => void
  onAddSub: () => void
  onMove: () => void
  onDelete: () => void
  onAddCard: () => void
  onImport: () => void
  onEditCard: (card: CuratedCard) => void
  onDeleteCard: (card: CuratedCard) => void
  dialogs: ReactNode
}

function BackLink({ parent }: { parent: TreeNodeData | null }) {
  const t = useT()
  const className = buttonVariants({ variant: 'ghost', size: 'sm', className: 'max-w-full self-start' })
  const label = (
    <>
      <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
      <span className="truncate whitespace-nowrap">{parent === null ? t('admin.nav.curated') : deckTitle(parent)}</span>
    </>
  )
  return parent === null ? (
    <AppLink to="/admin/content/decks" className={className}>
      {label}
    </AppLink>
  ) : (
    <AppLink to="/admin/content/decks/$deckId" params={{ deckId: parent.id }} className={className}>
      {label}
    </AppLink>
  )
}

const STEP_LABEL = {
  'draft.review': 'admin.decks.step.draft.review',
  'review.published': 'admin.decks.step.review.published',
  'review.draft': 'admin.decks.step.review.draft',
  'published.archived': 'admin.decks.step.published.archived',
  'published.draft': 'admin.decks.step.published.draft',
  'archived.draft': 'admin.decks.step.archived.draft',
} as const satisfies Record<string, MessageId>

function stepsOf(t: ReturnType<typeof useT>, deck: CuratedDeckDetail, isAdmin: boolean, hasCards: boolean) {
  const steps = statusSteps(deck.status).map((step) => ({ ...step, label: t(STEP_LABEL[`${deck.status}.${step.to}` as keyof typeof STEP_LABEL]), allowed: canTakeStep(step, isAdmin) && (step.to !== 'review' || hasCards) }))
  const forward = deck.status === 'draft' || deck.status === 'review' ? steps[0] : undefined
  return { forward, others: steps.filter((step) => step !== forward) }
}

function statusHint(t: ReturnType<typeof useT>, deck: CuratedDeckDetail, isAdmin: boolean, hasCards: boolean): string {
  if (deck.status === 'draft' && !hasCards) return t('admin.decks.card.emptyHint')
  if (deck.status === 'review' && !isAdmin) return t('admin.decks.waitingForAdmin')
  return t(`admin.decks.summaryHint.${deck.status}`)
}

const SPLIT_PREVIEW_QUERY = '(width >= 64rem)'

export function CuratedDeckView(props: CuratedDeckViewProps) {
  const t = useT()
  const splitPreview = useMediaQuery(SPLIT_PREVIEW_QUERY)
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const { status, deck, node, parent, root, facts, isAdmin, busy } = props
  if (status !== 'ready' || deck === null) {
    return (
      <AdminPageShell measure="wide" kind="detail" density="compact">
        <BackLink parent={null} />
        {status === 'loading' ? (
          <SectionSurface role="status" aria-label={t('common.loading')} className="flex flex-col gap-4 p-5 md:p-6">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-64" />
          </SectionSurface>
        ) : status === 'notFound' ? (
          <SectionSurface density="flush" className="px-0 py-6 max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none sm:p-6 md:p-10">
            <Empty className="p-0 text-wrap md:p-0">
              <EmptyHeader>
                <EmptyTitle>{t('admin.decks.notFound')}</EmptyTitle>
                <EmptyDescription>{t('admin.content.subtitle.decks')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </SectionSurface>
        ) : (
          <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
            {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
            <AlertTitle>{t('admin.content.loadFailed')}</AlertTitle>
            {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
            <AlertAction>
              <Button variant="outline" size="sm" onClick={props.onRetry}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {t('common.retry')}
              </Button>
            </AlertAction>
          </Alert>
        )}
      </AdminPageShell>
    )
  }
  const draft = deck.status === 'draft'
  const hasCards = (node?.cardTotal ?? deck.cards.length) > 0
  const topDeck = deck.parentId === null
  const { forward, others } = stepsOf(t, deck, isAdmin, hasCards)
  const holdsSubDecks = (node?.children.length ?? 0) > 0
  const canAddSub = draft && deck.cards.length === 0
  const previewCard = deck.cards.find((card) => card.id === selectedCardId) ?? deck.cards[0] ?? null
  return (
    <AdminPageShell measure="wide" kind="detail" density="compact">
      <BackLink parent={parent} />
      <header data-part="ph" className="flex flex-col items-start gap-4 xl:flex-row xl:items-end xl:justify-between xl:gap-6">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 data-free-name="" className="text-balance break-words type-title text-foreground md:max-lg:type-heading">{deckTitle(deck)}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <CuratedStatusBadge status={deck.status} />
            <p className="text-pretty type-meta text-muted-foreground">
              {topDeck || root === null ? statusHint(t, deck, isAdmin, hasCards) : t('admin.decks.followsRoot', { name: deckTitle(root) })}
            </p>
          </div>
        </div>
        <ActionGroup className="gap-2 xl:w-auto">
          {topDeck && forward !== undefined ? (
            <Button disabled={busy || !forward.allowed} onClick={() => props.onStep(forward.to)}>
              <SendIcon data-icon="inline-start" aria-hidden="true" />
              {forward.label}
            </Button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" disabled={busy} />}>
              <EllipsisIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.decks.manage')}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuGroup>
                <DropdownMenuItem disabled={!draft} onClick={props.onEdit}>
                  {t('admin.decks.edit')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!canAddSub} onClick={props.onAddSub}>
                  {t('admin.decks.addSub')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!draft} onClick={props.onMove}>
                  {t('admin.decks.move')}
                </DropdownMenuItem>
                {topDeck
                  ? others.map((step) => (
                      <DropdownMenuItem key={step.to} disabled={!step.allowed} onClick={() => props.onStep(step.to)}>
                        {step.label}
                      </DropdownMenuItem>
                    ))
                  : null}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem variant="destructive" disabled={!draft} onClick={props.onDelete}>
                  {t('admin.decks.delete')}
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </ActionGroup>
      </header>
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="@container flex min-w-0 flex-col gap-6 lg:col-span-8">
          <CuratedCardList
            cards={deck.cards}
            editable={draft && !holdsSubDecks}
            holdsSubDecks={holdsSubDecks}
            busy={busy}
            selectedCardId={splitPreview ? (previewCard?.id ?? null) : null}
            onSelectCard={splitPreview ? (card) => setSelectedCardId(card.id) : undefined}
            onAdd={props.onAddCard}
            onImport={props.onImport}
            onEdit={props.onEditCard}
            onDelete={props.onDeleteCard}
          />
          {node === null ? null : <CuratedSubDecks node={node} />}
        </div>
        <aside className="@container flex min-w-0 flex-col gap-5 lg:sticky lg:top-16 lg:col-span-4">
          {splitPreview ? (
            <SectionSurface as="section" density="compact" radius="lg" aria-label={t('admin.content.cardPreview')} className="flex flex-col items-center gap-3 p-4">
              <h2 className="self-start type-label text-foreground">{t('admin.content.cardPreview')}</h2>
              {previewCard === null ? (
                <p className="type-meta text-muted-foreground">{t('admin.content.cardPreviewEmpty')}</p>
              ) : (
                <StudyCard size="small" stacked={false}>
                  <StudyCardHeader>
                    <StudyCardDeck>{deckTitle(deck)}</StudyCardDeck>
                  </StudyCardHeader>
                  <StudyCardWord lang="ko">{previewCard.firstText}</StudyCardWord>
                  {previewCard.firstTranscription ? <StudyCardReading>{previewCard.firstTranscription}</StudyCardReading> : null}
                  <StudyCardFooter>
                    <span className="truncate text-object-muted-foreground">{previewCard.secondText}</span>
                  </StudyCardFooter>
                </StudyCard>
              )}
            </SectionSurface>
          ) : null}
          <CuratedDeckFactsList deck={deck} facts={facts} />
        </aside>
      </div>
      {props.dialogs}
    </AdminPageShell>
  )
}
