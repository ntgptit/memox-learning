import { useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import type { MessageId } from '@/l10n/messages'

export type PaletteCellState = 'empty' | 'answered' | 'right' | 'wrong'
export type PaletteFilter = 'all' | 'unanswered' | 'bookmarked'

export interface PaletteCell {
  number: number
  state: PaletteCellState
  bookmarked: boolean
}

export interface ExamPaletteProps {
  cells: readonly PaletteCell[]
  current: number
  onJump: (index: number) => void
  heading?: string
  headingEnd?: ReactNode
  graded?: boolean
  roomy?: boolean
}

const LABEL: Readonly<Record<PaletteCellState, MessageId>> = {
  empty: 'exam.palette.item.empty',
  answered: 'exam.palette.item.answered',
  right: 'exam.palette.item.correct',
  wrong: 'exam.palette.item.wrong',
}

const FILTERS: ReadonlyArray<{ id: PaletteFilter; label: MessageId }> = [
  { id: 'all', label: 'exam.palette.filter.all' },
  { id: 'unanswered', label: 'exam.palette.filter.unanswered' },
  { id: 'bookmarked', label: 'exam.palette.filter.bookmarked' },
]

const CURRENT = 'bg-primary text-primary-foreground'

const MARK: Readonly<Record<PaletteCellState, string>> = {
  empty: 'bg-surface-tint text-muted-foreground inset-ring inset-ring-border',
  answered: 'bg-accent text-accent-foreground inset-ring inset-ring-accent-foreground/25',
  right: 'bg-success-muted text-success inset-ring inset-ring-success/40',
  wrong: 'bg-destructive-muted text-destructive inset-ring inset-ring-destructive/40',
}

const FLAG = 'bg-pillar-award-foreground'

function LegendItem({ swatch, children }: { swatch: string; children: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className={cn('size-3 shrink-0 rounded-xs', swatch)} />
      {children}
    </li>
  )
}

export function ExamPalette({ cells, current, onJump, heading, headingEnd, graded = false, roomy = false }: ExamPaletteProps) {
  const t = useT()
  const [filter, setFilter] = useState<PaletteFilter>('all')
  const checked = new Set(cells.map((cell) => cell.state))
  const visible = cells
    .map((cell, index) => ({ cell, index }))
    .filter(({ cell }) => (filter === 'all' ? true : filter === 'unanswered' ? cell.state === 'empty' : cell.bookmarked))

  return (
    <div className={cn('@container flex min-w-0 flex-col gap-4', roomy && 'flex-1')}>
      {heading === undefined && headingEnd === undefined ? null : (
        <div className="flex items-center justify-between gap-2">
          {heading === undefined ? null : <h2 className="min-w-0 truncate type-item text-foreground">{heading}</h2>}
          {headingEnd === undefined ? null : <div className="shrink-0">{headingEnd}</div>}
        </div>
      )}
      <div data-filter-bar="" className="-my-1 min-w-0 max-w-full scrollbar-none overflow-x-auto py-1">
        <Tabs value={filter} onValueChange={(value: PaletteFilter) => setFilter(value)} className="w-full">
          <TabsList aria-label={t('exam.palette.title')} className="grid min-w-full grid-cols-3">
            {FILTERS.map((item) => (
              <TabsTrigger key={item.id} value={item.id} className="px-1.5 @xs:px-2.5">
                {t(item.label)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <div className={cn(roomy && 'min-h-48 flex-1')}>
        {visible.length === 0 ? (
          <p className="py-6 text-center type-meta text-muted-foreground">{t('exam.palette.filterEmpty')}</p>
        ) : (
          <ol
            className={cn(
              'grid grid-cols-5 @xs:grid-cols-6',
              roomy ? '@lg:grid-cols-8 @2xl:grid-cols-10 gap-1.5' : '@sm:grid-cols-8 @md:grid-cols-10 gap-1 pointer-coarse:gap-2',
            )}
          >
            {visible.map(({ cell, index }) => {
              const label = t(LABEL[cell.state], { number: cell.number })
              const here = index === current
              return (
                <li key={cell.number} className="grid place-items-center">
                  <Button
                    variant="quiet"
                    size={roomy ? 'icon' : 'icon-sm'}
                    aria-label={cell.bookmarked ? `${label}, ${t('exam.palette.bookmarked')}` : label}
                    aria-current={here ? 'step' : undefined}
                    onClick={() => onJump(index)}
                  >
                    <span aria-hidden="true" className={cn('relative grid place-items-center overflow-hidden rounded-md type-label tabular-nums', roomy ? 'size-10' : 'size-8', here ? CURRENT : MARK[cell.state])}>
                      {cell.number}
                      {cell.bookmarked ? <span className={cn('absolute top-0 right-0 size-2.5 rounded-bl-md', FLAG)} /> : null}
                    </span>
                  </Button>
                </li>
              )
            })}
          </ol>
        )}
      </div>
      <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-2 type-meta text-muted-foreground">
        {graded ? null : <LegendItem swatch={CURRENT}>{t('exam.palette.legend.current')}</LegendItem>}
        {graded ? null : <LegendItem swatch={MARK.answered}>{t('exam.palette.legend.answered')}</LegendItem>}
        {graded || checked.has('right') ? <LegendItem swatch={MARK.right}>{t('exam.chip.correct')}</LegendItem> : null}
        {graded || checked.has('wrong') ? <LegendItem swatch={MARK.wrong}>{t('exam.chip.wrong')}</LegendItem> : null}
        {graded ? <LegendItem swatch={MARK.empty}>{t('exam.chip.unanswered')}</LegendItem> : null}
        <LegendItem swatch={FLAG}>{t('exam.palette.legend.bookmarked')}</LegendItem>
      </ul>
    </div>
  )
}
