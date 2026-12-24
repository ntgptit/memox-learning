import { CornerDownLeftIcon, SearchIcon, XIcon, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/shared/lib/utils'

import { commandPaletteShortcutLabel } from './use-command-palette-shortcut'

export type CommandPaletteTone = 'vocab' | 'exam' | 'story' | 'class' | 'progress' | 'award' | 'secondary' | 'accent'

export interface CommandPaletteItem {
  id: string
  label: string
  subtitle?: string
  badge?: string
  tone?: CommandPaletteTone
  icon: LucideIcon
  onSelect: () => void
}

export interface CommandPaletteGroup {
  id: string
  label: string
  items: readonly CommandPaletteItem[]
}

export interface CommandPaletteEmptyAction {
  label: string
  onSelect: () => void
}

export interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  query: string
  onQueryChange: (query: string) => void
  title: string
  description: string
  placeholder: string
  emptyLabel: string
  emptyAction?: CommandPaletteEmptyAction | null
  closeLabel: string
  clearLabel: string
  hints: { navigate: string; select: string; close: string }
  groups: readonly CommandPaletteGroup[]
}

const ICON_TONE: Readonly<Record<CommandPaletteTone, string>> = {
  vocab: 'bg-pillar-vocab text-pillar-vocab-foreground',
  exam: 'bg-pillar-exam text-pillar-exam-foreground',
  story: 'bg-pillar-story text-pillar-story-foreground',
  class: 'bg-pillar-class text-pillar-class-foreground',
  progress: 'bg-pillar-progress text-pillar-progress-foreground',
  award: 'bg-pillar-award text-pillar-award-foreground',
  accent: 'bg-accent text-accent-foreground',
  secondary: 'bg-secondary text-muted-foreground',
}

function KeyHint({ keys, label }: { keys: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <kbd className="rounded-sm border border-border bg-secondary px-1.5 py-0.5 type-label text-foreground">{keys}</kbd>
      {label}
    </span>
  )
}

export function CommandPaletteTrigger({ label, shortcut, className, onClick }: { label: string; shortcut?: string; className?: string; onClick: () => void }) {
  const keys = shortcut ?? commandPaletteShortcutLabel()
  return (
    <Button type="button" variant="outline" size="default" aria-keyshortcuts="Control+K Meta+K" onClick={onClick} className={cn('justify-between gap-3', className)}>
      <span className="inline-flex min-w-0 items-center gap-2 text-muted-foreground">
        <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="truncate type-meta">{label}</span>
      </span>
      <kbd aria-hidden="true" className="shrink-0 large-type:hidden rounded-sm border border-border bg-secondary px-1.5 py-0.5 type-label text-muted-foreground">
        {keys}
      </kbd>
    </Button>
  )
}

export function CommandPalette({
  open,
  onOpenChange,
  query,
  onQueryChange,
  title,
  description,
  placeholder,
  emptyLabel,
  emptyAction = null,
  closeLabel,
  clearLabel,
  hints,
  groups,
}: CommandPaletteProps) {
  const baseId = useId()
  const listboxId = `${baseId}-listbox`
  const inputRef = useRef<HTMLInputElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const wasOpenRef = useRef(false)
  const closedBySelectionRef = useRef(false)
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null)
  const keyboardNavRef = useRef(false)
  const optionRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const visibleGroups = useMemo(() => groups.filter((group) => group.items.length > 0), [groups])
  const flatItems = useMemo(() => visibleGroups.flatMap((group) => group.items), [visibleGroups])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const activeIndex = useMemo(() => {
    if (flatItems.length === 0) return -1
    if (selectedId === null) return 0
    const found = flatItems.findIndex((item) => item.id === selectedId)
    return found === -1 ? 0 : found
  }, [flatItems, selectedId])
  const activeItem = activeIndex >= 0 ? flatItems[activeIndex] ?? null : null
  const optionId = (id: string) => `${baseId}-opt-${id}`

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      closedBySelectionRef.current = false
      const active = document.activeElement
      if (active instanceof HTMLElement && active !== document.body && !active.closest('[data-slot="command-palette"]')) {
        openerRef.current = active
      }
    } else if (!open && wasOpenRef.current) {
      pointerPosRef.current = null
      keyboardNavRef.current = false
      if (!closedBySelectionRef.current) {
        const opener = openerRef.current
        if (opener !== null && opener.isConnected) {
          queueMicrotask(() => {
            if (opener.isConnected && (document.activeElement === document.body || document.activeElement === null)) opener.focus()
          })
        }
      }
      closedBySelectionRef.current = false
    }
    wasOpenRef.current = open
  }, [open])

  useEffect(() => {
    if (!open || activeItem === null) return
    optionRefs.current.get(activeItem.id)?.scrollIntoView?.({ block: 'nearest' })
  }, [activeItem, open])

  const selectItem = (item: CommandPaletteItem) => {
    closedBySelectionRef.current = true
    onOpenChange(false)
    item.onSelect()
  }

  const runEmptyAction = () => {
    if (emptyAction === null) return
    closedBySelectionRef.current = true
    onOpenChange(false)
    emptyAction.onSelect()
  }

  const moveSelection = (delta: number) => {
    if (flatItems.length === 0) return
    keyboardNavRef.current = true
    const nextItem = flatItems[(activeIndex + delta + flatItems.length) % flatItems.length]
    if (nextItem !== undefined) setSelectedId(nextItem.id)
  }

  const handleOptionPointerMove = (itemId: string, clientX: number, clientY: number) => {
    const previous = pointerPosRef.current
    if (previous === null) {
      pointerPosRef.current = { x: clientX, y: clientY }
      if (!keyboardNavRef.current) setSelectedId(itemId)
      return
    }
    if (previous.x === clientX && previous.y === clientY) return
    pointerPosRef.current = { x: clientX, y: clientY }
    keyboardNavRef.current = false
    setSelectedId(itemId)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setSelectedId(null)
          pointerPosRef.current = null
          keyboardNavRef.current = false
        }
        onOpenChange(next)
      }}
    >
      <DialogContent data-slot="command-palette" showCloseButton={false} closeLabel={closeLabel} initialFocus={inputRef} finalFocus={() => (closedBySelectionRef.current ? false : (openerRef.current ?? true))} className="gap-4 p-4 sm:max-w-150 md:p-5">
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <InputGroup>
          <InputGroupAddon align="inline-start">
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            ref={inputRef}
            autoFocus
            role="combobox"
            aria-label={title}
            aria-expanded="true"
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeItem === null ? undefined : optionId(activeItem.id)}
            placeholder={placeholder}
            value={query}
            onChange={(event) => {
              setSelectedId(null)
              keyboardNavRef.current = false
              onQueryChange(event.target.value)
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                moveSelection(1)
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                moveSelection(-1)
              } else if (event.key === 'Home' && flatItems.length > 0) {
                event.preventDefault()
                keyboardNavRef.current = true
                setSelectedId(flatItems[0]?.id ?? null)
              } else if (event.key === 'End' && flatItems.length > 0) {
                event.preventDefault()
                keyboardNavRef.current = true
                setSelectedId(flatItems.at(-1)?.id ?? null)
              } else if (event.key === 'Enter' && activeItem !== null) {
                event.preventDefault()
                selectItem(activeItem)
              }
            }}
          />
          {query !== '' ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-sm" aria-label={clearLabel} onClick={() => { setSelectedId(null); onQueryChange(''); inputRef.current?.focus() }}>
                <XIcon aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
        </InputGroup>

        <div id={listboxId} role="listbox" aria-label={title} className="flex max-h-96 min-h-24 flex-col gap-3 overflow-y-auto pr-0.5">
          {visibleGroups.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p role="status" className="type-meta text-muted-foreground">{emptyLabel}</p>
              {emptyAction === null ? null : (
                <Button type="button" variant="outline" size="sm" onClick={runEmptyAction}>
                  <SearchIcon data-icon="inline-start" aria-hidden="true" />
                  {emptyAction.label}
                </Button>
              )}
            </div>
          ) : (
            visibleGroups.map((group) => {
              const groupLabelId = `${baseId}-grp-${group.id}`
              return (
                <div key={group.id} role="group" aria-labelledby={groupLabelId} className="flex flex-col gap-1">
                  <p id={groupLabelId} className="px-2.5 pt-1 pb-0.5 type-label text-muted-foreground">{group.label}</p>
                  {group.items.map((item) => {
                    const Icon = item.icon
                    const isActive = activeItem?.id === item.id
                    const tone = item.tone ?? 'secondary'
                    return (
                      <div
                        key={item.id}
                        id={optionId(item.id)}
                        ref={(node) => { if (node === null) optionRefs.current.delete(item.id); else optionRefs.current.set(item.id, node) }}
                        role="option"
                        aria-selected={isActive}
                        data-active={isActive ? '' : undefined}
                        className={cn('flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2 motion-safe:transition-colors', isActive ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-secondary')}
                        onPointerMove={(event) => handleOptionPointerMove(item.id, event.clientX, event.clientY)}
                        onClick={() => selectItem(item)}
                      >
                        <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-xl', ICON_TONE[tone])}>
                          <Icon className="size-4.5" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate type-item text-foreground">{item.label}</span>
                          {item.subtitle === undefined || item.subtitle === '' ? null : <span className="truncate type-meta text-muted-foreground">{item.subtitle}</span>}
                        </span>
                        {item.badge === undefined ? null : <Badge variant={tone === 'secondary' ? 'secondary' : tone}>{item.badge}</Badge>}
                        {isActive ? <CornerDownLeftIcon aria-hidden="true" className="size-4 shrink-0 text-link" /> : null}
                      </div>
                    )
                  })}
                </div>
              )
            })
          )}
        </div>

        <Separator className="hidden sm:block" />
        <div className="hidden items-center justify-between gap-4 type-meta text-muted-foreground sm:flex">
          <div className="flex items-center gap-4">
            <KeyHint keys="↑↓" label={hints.navigate} />
            <KeyHint keys="↵" label={hints.select} />
          </div>
          <KeyHint keys="Esc" label={hints.close} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
