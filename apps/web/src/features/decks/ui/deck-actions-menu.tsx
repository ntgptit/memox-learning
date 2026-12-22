import {
  CopyIcon,
  EllipsisIcon,
  EllipsisVerticalIcon,
  EyeIcon,
  EyeOffIcon,
  FileSpreadsheetIcon,
  FolderPlusIcon,
  GamepadIcon,
  PencilIcon,
  PlayIcon,
  RotateCcwIcon,
  SquarePlusIcon,
  TargetIcon,
  Trash2Icon,
  UndoIcon,
  UploadIcon,
  type LucideIcon,
} from 'lucide-react'
import { cloneElement, useState, type ReactElement, type ReactNode } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetList, SheetTitle, SheetTrigger, sheetRowClassName } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, DeckCoverThumb } from '@/shared/ui'

import type { DeckOtherReviewMode } from '../domain/deck-review-mode'

export interface DeckActionsMenuProps {
  deckId: string
  deckName: string
  pair?: string
  illustrationKey?: number | null
  cardCount?: number
  isFolder?: boolean
  newCount: number
  learningCount: number
  playableCount: number
  primaryLearns: boolean
  hasOwnCards: boolean
  hidden: boolean
  onCopy: () => void
  onExportCsv: () => void
  onExportExcel: () => void
  onToggleHidden: () => void
  onRelearn: () => void
  onReset: () => void
  onDelete: () => void
  placement?: 'page' | 'tile'
  step?: { action: 'review' | 'learn' | 'resume'; dueCount: number; newCount: number }
}

type LinkElement = ReactElement<{ className?: string; onClick?: () => void; children?: ReactNode }>
type Entry =
  | { kind: 'link'; icon: LucideIcon; label: string; count?: string; link: LinkElement }
  | { kind: 'off'; icon: LucideIcon; label: string; count?: string }
  | { kind: 'action'; icon: LucideIcon; label: string; onSelect: () => void; destructive?: boolean }

const reviewLink = (deckId: string, mode: DeckOtherReviewMode): LinkElement => <AppLink to="/decks/$deckId/review" params={{ deckId }} search={{ mode }} />

function useEntries(props: DeckActionsMenuProps): { modes: Entry[]; manage: Entry[]; danger: Entry[] } {
  const t = useT()
  const { deckId, newCount, learningCount, playableCount, hasOwnCards, hidden, step } = props
  const learnsAlready = props.primaryLearns || step?.action === 'learn' || step?.action === 'resume'
  const cards = (count: number) => t('deck.home.cards', { count })
  const mode = (icon: LucideIcon, label: string, link: LinkElement | null, count?: string): Entry =>
    link === null ? { kind: 'off', icon, label, count } : { kind: 'link', icon, label, count, link }
  const modes: Entry[] = []
  if (step !== undefined) {
    modes.push(
      step.action === 'review'
        ? { kind: 'link', icon: RotateCcwIcon, label: t('deck.home.cta.review', { count: step.dueCount }), link: <AppLink to="/decks/$deckId/review" params={{ deckId }} /> }
        : {
            kind: 'link',
            icon: SquarePlusIcon,
            label: step.action === 'resume' ? t('deck.home.hero.action.resume') : t('deck.home.cta.learn', { count: step.newCount }),
            link: <AppLink to="/decks/$deckId/learn" params={{ deckId }} search={step.action === 'resume' ? { session: 'continue' } : {}} />,
          },
    )
  }
  if (!learnsAlready) modes.push(mode(SquarePlusIcon, t('deck.study.learn'), newCount > 0 ? <AppLink to="/decks/$deckId/learn" params={{ deckId }} /> : null, cards(newCount)))
  modes.push(
    mode(RotateCcwIcon, t('deck.detail.earlyReview'), learningCount > 0 ? reviewLink(deckId, 'repeat_intermediate') : null, cards(learningCount)),
    mode(TargetIcon, t('review.mode.check'), playableCount > 0 ? reviewLink(deckId, 'check') : null),
    mode(GamepadIcon, t('deck.detail.singleGame'), playableCount > 0 ? reviewLink(deckId, 'single_game') : null),
    mode(PlayIcon, t('autoplay.title'), playableCount > 0 ? <AppLink to="/decks/$deckId/auto-play" params={{ deckId }} /> : null),
  )
  const manage: Entry[] = [
    { kind: 'link', icon: PencilIcon, label: t('deck.manage.edit'), link: <AppLink to="/decks/$deckId/edit" params={{ deckId }} /> },
    hasOwnCards
      ? { kind: 'off', icon: FolderPlusIcon, label: t('deck.manage.addSub'), count: t('deck.menu.addSubLocked') }
      : { kind: 'link', icon: FolderPlusIcon, label: t('deck.manage.addSub'), link: <AppLink to="/decks/new" search={{ parent: deckId }} /> },
    { kind: 'action', icon: CopyIcon, label: t('deck.copy.button'), onSelect: props.onCopy },
    ...(hasOwnCards ? [{ kind: 'action', icon: UploadIcon, label: t('export.csv.button'), onSelect: props.onExportCsv } satisfies Entry] : []),
    { kind: 'action', icon: FileSpreadsheetIcon, label: t('export.excel.button'), onSelect: props.onExportExcel },
    { kind: 'action', icon: hidden ? EyeIcon : EyeOffIcon, label: t(hidden ? 'deck.manage.show' : 'deck.manage.hide'), onSelect: props.onToggleHidden },
    { kind: 'action', icon: UndoIcon, label: t('deck.menu.relearn'), onSelect: props.onRelearn },
    { kind: 'action', icon: RotateCcwIcon, label: t('deck.manage.reset'), onSelect: props.onReset },
  ]
  const danger: Entry[] = [{ kind: 'action', icon: Trash2Icon, label: t('deck.manage.delete'), onSelect: props.onDelete, destructive: true }]
  return { modes, manage, danger }
}

function DropdownEntry({ entry }: { entry: Entry }) {
  const Icon = entry.icon
  const content = (
    <>
      <Icon aria-hidden="true" />
      {entry.label}
      {entry.kind !== 'action' && entry.count !== undefined ? <DropdownMenuShortcut>{entry.count}</DropdownMenuShortcut> : null}
    </>
  )
  if (entry.kind === 'off') return <DropdownMenuItem disabled>{content}</DropdownMenuItem>
  if (entry.kind === 'link') return <DropdownMenuItem render={entry.link}>{content}</DropdownMenuItem>
  return (
    <DropdownMenuItem variant={entry.destructive ? 'destructive' : 'default'} onClick={entry.onSelect}>
      {content}
    </DropdownMenuItem>
  )
}

function SheetTile({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const Icon = entry.icon
  const body = (
    <>
      <Icon data-icon="inline-start" aria-hidden="true" />
      <span className="truncate">{entry.label}</span>
    </>
  )
  if (entry.kind === 'link') {
    return cloneElement(entry.link, { onClick: onDone, className: buttonVariants({ variant: 'secondary', className: 'w-full justify-start' }), children: body })
  }
  return (
    <Button variant="secondary" className="w-full justify-start" disabled={entry.kind === 'off'} onClick={entry.kind === 'action' ? entry.onSelect : undefined}>
      {body}
    </Button>
  )
}

function SheetRow({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const Icon = entry.icon
  const body = (
    <>
      <Icon data-icon="inline-start" aria-hidden="true" />
      <span className="truncate">{entry.label}</span>
      {entry.kind !== 'action' && entry.count !== undefined ? <span className="ml-auto truncate type-meta text-muted-foreground">{entry.count}</span> : null}
    </>
  )
  if (entry.kind === 'link') {
    return cloneElement(entry.link, { onClick: onDone, className: buttonVariants({ variant: 'quiet', className: sheetRowClassName }), children: body })
  }
  if (entry.kind === 'off') {
    return (
      <Button variant="quiet" className={sheetRowClassName} disabled>
        {body}
      </Button>
    )
  }
  return (
    <Button
      variant={entry.destructive ? 'destructive' : 'quiet'}
      className={sheetRowClassName}
      onClick={() => {
        onDone()
        entry.onSelect()
      }}
    >
      {body}
    </Button>
  )
}

export function DeckActionsMenu(props: DeckActionsMenuProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const [open, setOpen] = useState(false)
  const { modes, manage, danger } = useEntries(props)
  const { deckId, deckName, pair, illustrationKey, placement = 'page' } = props
  const label = t('deck.home.actionsFor', { name: deckName })
  const trigger =
    placement === 'tile' ? (
      <Button variant="quiet" size="icon-sm" aria-label={label} />
    ) : (
      <Button data-part="dhead/cl/menu" variant="outline" size="icon" aria-label={label} />
    )
  const triggerIcon = placement === 'tile' ? <EllipsisVerticalIcon /> : <EllipsisIcon />

  if (desktop) {
    return (
      <TooltipProvider delay={200}>
        <DropdownMenu>
          <Tooltip>
            <DropdownMenuTrigger render={<TooltipTrigger render={trigger} />}>
              {triggerIcon}
            </DropdownMenuTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="w-72">
            {[modes, manage, danger].map((group, index) => (
              <DropdownMenuGroup key={index}>
                {index === 0 ? null : <DropdownMenuSeparator />}
                {group.map((entry) => (
                  <DropdownEntry key={entry.label} entry={entry} />
                ))}
              </DropdownMenuGroup>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </TooltipProvider>
    )
  }

  const done = () => setOpen(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={trigger}>
        {triggerIcon}
      </SheetTrigger>
      <SheetContent side="bottom" closeLabel={t('common.close')}>
        <SheetHeader className="flex-row items-center gap-3">
          <DeckCoverThumb kind={props.isFolder ? 'folder' : 'deck'} cardCount={props.cardCount} illustration={{ key: illustrationKey, seed: deckId }} />
          <div className="flex min-w-0 flex-col">
            <SheetTitle className="truncate">{deckName}</SheetTitle>
            {pair === undefined ? null : <SheetDescription>{pair}</SheetDescription>}
          </div>
        </SheetHeader>
        <SheetBody>
          <ul aria-label={t('deck.manage.group.study')} className="grid grid-cols-2 gap-2">
            {modes.map((entry, index) => (
              <li key={entry.label} className={index === 0 && props.step !== undefined ? 'col-span-2 min-w-0' : 'min-w-0'}>
                <SheetTile entry={entry} onDone={done} />
              </li>
            ))}
          </ul>
          <SheetList separated>
            {manage.map((entry) => (
              <SheetRow key={entry.label} entry={entry} onDone={done} />
            ))}
          </SheetList>
          <SheetList separated>
            {danger.map((entry) => (
              <SheetRow key={entry.label} entry={entry} onDone={done} />
            ))}
          </SheetList>
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}
