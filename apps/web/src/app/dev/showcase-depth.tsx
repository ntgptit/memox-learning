import { FolderOpenIcon, SearchIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/shared/lib/utils'

import { PREVIEW_STATES, previewState, type PreviewState } from './preview-state'
import { SAMPLE } from './showcase-samples'
import { ShowcaseSection, StateMatrix } from './showcase-section'

const MODES = [
  { id: 'light', label: 'Sáng', className: 'scheme-paper' },
  { id: 'dark', label: 'Tối', className: 'dark' },
] as const

const TIERS = [
  { name: 'surface-canvas', note: 'nền trang, giữ --background', className: 'bg-surface-canvas text-foreground ring-1 ring-border' },
  { name: 'surface-raised', note: 'panel, thẻ, sheet: shadow-card-rest', className: 'bg-surface-raised text-foreground shadow-card-rest' },
  { name: 'surface-paper', note: 'giấy vật thể, sáng ở cả hai chế độ', className: 'bg-surface-paper text-object-foreground shadow-paper-lift' },
] as const

const SHADOWS = [
  { name: 'shadow-card-rest', className: 'shadow-card-rest' },
  { name: 'shadow-card-hover', className: 'shadow-card-hover' },
  { name: 'shadow-paper-lift', className: 'shadow-paper-lift' },
  { name: 'shadow-popover-elevated', className: 'shadow-popover-elevated' },
] as const

const GROUNDS = [
  { name: 'canvas', className: 'bg-surface-canvas' },
  { name: 'muted', className: 'bg-muted' },
  { name: 'raised', className: 'bg-surface-raised shadow-card-rest' },
] as const

const BUTTON_ROWS = ['default', 'outline', 'secondary', 'ghost'] as const
const FIELD_ROWS = ['input', 'group', 'select', 'textarea'] as const
const FIELD_STATES: readonly PreviewState[] = ['default', 'hover', 'focus', 'invalid', 'disabled']
const CHIPS = ['secondary', 'accent', 'success', 'vocab', 'exam', 'story', 'class', 'progress', 'award'] as const
const LANGUAGES = [
  { label: 'Tiếng Hàn', value: 'ko' },
  { label: 'Tiếng Anh', value: 'en' },
]

function ModePanels({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-6">
      {MODES.map((mode) => (
        <div key={mode.id} data-mode={mode.id} className={cn('flex min-w-0 flex-col gap-4 rounded-box bg-background p-4 text-foreground ring-1 ring-border md:p-6', mode.className)}>
          <p className="text-muted-foreground type-label">{mode.label}</p>
          {children}
        </div>
      ))}
    </div>
  )
}

function FieldCell({ row, state }: { row: (typeof FIELD_ROWS)[number]; state: PreviewState }) {
  const preview = previewState(state)
  if (row === 'input') return <Input aria-label={SAMPLE.fieldLabel} defaultValue={SAMPLE.fieldValue} {...preview} />
  if (row === 'textarea') return <Textarea aria-label={SAMPLE.note} defaultValue={SAMPLE.fieldValue} {...preview} />
  if (row === 'select')
    return (
      <Select items={LANGUAGES} defaultValue="ko">
        <SelectTrigger aria-label={SAMPLE.fieldLabel} className="w-full" {...preview}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {LANGUAGES.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    )
  return (
    <InputGroup data-preview={state === 'hover' ? 'hover' : undefined} data-disabled={state === 'disabled' ? 'true' : undefined}>
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput aria-label={SAMPLE.search} placeholder={SAMPLE.search} {...previewState(state === 'hover' ? 'default' : state)} />
    </InputGroup>
  )
}

function Tiers() {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {TIERS.map((tier) => (
        <li key={tier.name} className={cn('flex min-h-28 flex-col justify-end gap-1 rounded-box p-4', tier.className)}>
          <span className="type-label">{tier.name}</span>
          <span className="type-meta opacity-80">{tier.note}</span>
        </li>
      ))}
    </ul>
  )
}

function ShadowLadder() {
  return (
    <ul className="grid grid-cols-2 gap-6 md:grid-cols-4">
      {SHADOWS.map((shadow) => (
        <li key={shadow.name} className={cn('flex min-h-24 min-w-0 items-end rounded-box bg-surface-raised p-4 type-meta break-words text-muted-foreground', shadow.className)}>
          {shadow.name}
        </li>
      ))}
    </ul>
  )
}

function ChipGrounds() {
  return (
    <div className="grid gap-3">
      {GROUNDS.map((ground) => (
        <div key={ground.name} className={cn('flex flex-wrap items-center gap-2 rounded-box p-3', ground.className)}>
          <span className="w-16 shrink-0 text-muted-foreground type-meta">{ground.name}</span>
          {CHIPS.map((chip) => (
            <Badge key={chip} variant={chip}>
              {chip}
            </Badge>
          ))}
        </div>
      ))}
    </div>
  )
}

function OverlayMaterial() {
  return (
    <div className="relative flex min-h-48 items-center justify-center overflow-hidden rounded-box bg-surface-canvas">
      <div aria-hidden="true" className="absolute inset-0 bg-scrim" />
      <div className="relative flex w-64 flex-col gap-2 rounded-4xl bg-popover p-6 text-popover-foreground shadow-popover-elevated ring-1 ring-foreground/5">
        <span className="type-item">{SAMPLE.sheetTitle}</span>
        <span className="text-muted-foreground type-meta">{SAMPLE.sheetBody}</span>
      </div>
    </div>
  )
}

export function ShowcaseDepth() {
  return (
    <ShowcaseSection
      id="depth"
      title="Độ sâu và ánh sáng (M29 29.2)"
      note="Ba tầng bề mặt, bóng đa lớp sắc mực, viền specular và ma trận trạng thái của sáu nhóm component lõi, ở sáng và tối cạnh nhau (Q29.1, Q29.2)."
    >
      <ModePanels>
        <Tiers />
        <ShadowLadder />
        <StateMatrix rows={BUTTON_ROWS} states={PREVIEW_STATES} render={(variant, state) => <Button variant={variant} {...previewState(state)}>{SAMPLE.shortLabel}</Button>} />
        <div className="flex min-w-0 flex-col gap-6 md:flex-row md:items-center">
          <div className="max-w-full overflow-x-auto pb-1">
            <Tabs defaultValue="due">
              <TabsList>
                <TabsTrigger value="due">Đến hạn</TabsTrigger>
                <TabsTrigger value="new" data-preview="hover">
                  Mới
                </TabsTrigger>
                <TabsTrigger value="known">Đã thuộc</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="max-w-full overflow-x-auto pb-1">
            <Tabs defaultValue="due">
              <TabsList variant="line">
                <TabsTrigger value="due">Đến hạn</TabsTrigger>
                <TabsTrigger value="new">Mới</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>
        <StateMatrix rows={FIELD_ROWS} states={FIELD_STATES} render={(row, state) => <FieldCell row={row} state={state} />} />
        <ChipGrounds />
        <OverlayMaterial />
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderOpenIcon />
            </EmptyMedia>
            <EmptyTitle>{SAMPLE.emptyTitle}</EmptyTitle>
            <EmptyDescription>{SAMPLE.emptyBody}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline">{SAMPLE.shortLabel}</Button>
          </EmptyContent>
        </Empty>
      </ModePanels>
    </ShowcaseSection>
  )
}
