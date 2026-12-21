import { CheckIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useState } from 'react'

import { SRS_LEARNED_POSITION, SRS_NEW_POSITION, srsBoxMaturityOf, type SrsBoxIndex } from '@/features/srs'
import { cn } from '@/shared/lib/utils'

import { ladderColumns, type BoxMove } from '../domain/box-moves'
import { useBoxName } from './use-box-name'

const STEP = ['h-1', 'h-3', 'h-5', 'h-7', 'h-9', 'h-11', 'h-13', 'h-15', 'h-17'] as const
const BOX_BAR_TONE: Readonly<Record<SrsBoxIndex, string>> = {
  0: 'bg-srs-box-0',
  1: 'bg-srs-box-1',
  2: 'bg-srs-box-2',
  3: 'bg-srs-box-3',
  4: 'bg-srs-box-4',
  5: 'bg-srs-box-5',
  6: 'bg-srs-box-6',
  7: 'bg-srs-box-7',
  8: 'bg-srs-box-8',
}
const BOX_LABEL_TONE: Readonly<Record<SrsBoxIndex, string>> = {
  0: 'text-srs-box-0-foreground',
  1: 'text-srs-box-1-foreground',
  2: 'text-srs-box-2-foreground',
  3: 'text-srs-box-3-foreground',
  4: 'text-srs-box-4-foreground',
  5: 'text-srs-box-5-foreground',
  6: 'text-srs-box-6-foreground',
  7: 'text-srs-box-7-foreground',
  8: 'text-srs-box-8-foreground',
}
const SETTLE_MS = 520
const CHIPS_SHOWN = 6
const CHIP_SPRING = { type: 'spring', stiffness: 170, damping: 22 } as const

function chipTone(move: BoxMove, settled: boolean): string {
  if (!settled || move.to === move.from) return 'bg-object ring-1 ring-object-edge'
  if (move.to === SRS_LEARNED_POSITION) return 'bg-success'
  return move.to > move.from ? 'bg-primary' : 'bg-object ring-1 ring-destructive/70'
}

export function BoxLadder({ moves, caption }: { moves: readonly BoxMove[]; caption?: string | undefined }) {
  const id = useId()
  const boxName = useBoxName()
  const reduce = useReducedMotion() === true
  const [settled, setSettled] = useState(reduce)
  const atEnd = reduce || settled
  useEffect(() => {
    if (atEnd) return
    const timer = window.setTimeout(() => setSettled(true), SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [atEnd])
  const columns = ladderColumns(moves)
  return (
    <figure data-part="focusmain/ladder" className="flex w-full max-w-150 flex-col gap-3">
      <div aria-hidden="true" className="flex items-end gap-1.5 md:gap-3">
        {columns.map((box, index) => {
          const here = moves.filter((move) => (atEnd ? move.to : move.from) === box)
          const boxIndex: SrsBoxIndex = srsBoxMaturityOf(box)?.index ?? 0
          return (
            <div key={box} data-box={box} data-srs-box={boxIndex} className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="h-5 text-center text-muted-foreground type-meta tabular-nums">{here.length > CHIPS_SHOWN ? here.length : null}</span>
              <div className="flex h-36 flex-col justify-end gap-1">
                {here.slice(0, CHIPS_SHOWN).map((move) =>
                  reduce ? (
                    <span key={move.id} className={cn('mx-1 h-2 shrink-0 rounded-sm shadow-object-back md:mx-2', chipTone(move, atEnd))} />
                  ) : (
                    <motion.span key={move.id} layoutId={`${id}-${move.id}`} transition={CHIP_SPRING} className={cn('mx-1 h-2 shrink-0 rounded-sm shadow-object-back md:mx-2', chipTone(move, atEnd))} />
                  ),
                )}
                <span className={cn('shrink-0 rounded-t-md ring-1 ring-border/70', BOX_BAR_TONE[boxIndex], STEP[Math.min(index, STEP.length - 1)])} />
              </div>
              <span className={cn('flex h-5 items-center justify-center type-meta tabular-nums', here.length > 0 ? BOX_LABEL_TONE[boxIndex] : 'text-muted-foreground')}>
                {box === SRS_LEARNED_POSITION ? <CheckIcon className="size-4" /> : box === SRS_NEW_POSITION ? null : box}
              </span>
            </div>
          )
        })}
      </div>
      <div aria-hidden="true" className="flex justify-between gap-3 text-muted-foreground type-meta">
        <span>{boxName(columns[0] ?? SRS_NEW_POSITION)}</span>
        <span>{boxName(SRS_LEARNED_POSITION)}</span>
      </div>
      {caption === undefined ? null : <figcaption className="text-muted-foreground type-meta">{caption}</figcaption>}
    </figure>
  )
}
