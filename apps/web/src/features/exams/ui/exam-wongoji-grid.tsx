import { motion, useReducedMotion } from 'motion/react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'

import { WONGOJI_COLS, type WongojiSheet, type WritingZone } from '../domain/wongoji'

const ZONE_LABEL: Record<WritingZone, 'exam.writing.zone.short' | 'exam.writing.zone.optimal' | 'exam.writing.zone.over'> = {
  short: 'exam.writing.zone.short',
  optimal: 'exam.writing.zone.optimal',
  over: 'exam.writing.zone.over',
}

const ZONE_VARIANT: Record<WritingZone, 'secondary' | 'success' | 'destructive'> = {
  short: 'secondary',
  optimal: 'success',
  over: 'destructive',
}

export interface ExamWongojiGridProps {
  sheet: WongojiSheet
  className?: string
}

export function ExamWongojiGrid({ sheet, className }: ExamWongojiGridProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const ratio = sheet.maxChars <= 0 ? 0 : Math.min(1, sheet.charCount / sheet.maxChars)
  const percent = clampPercent(Math.round(ratio * 100))

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="type-label text-foreground tabular-nums">
              {t('exam.writing.charProgress', { count: sheet.charCount, max: sheet.maxChars })}
            </span>
            <Badge variant={ZONE_VARIANT[sheet.zone]}>{t(ZONE_LABEL[sheet.zone])}</Badge>
          </div>
          <span className="type-meta text-muted-foreground tabular-nums">
            {t('exam.writing.targetRange', { min: sheet.minChars, max: sheet.maxChars })}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={t('exam.writing.charProgress', { count: sheet.charCount, max: sheet.maxChars })}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 w-full overflow-hidden rounded-full bg-rail"
        >
          <motion.div
            initial={reduced ? { scaleX: ratio } : { scaleX: 0 }}
            animate={{ scaleX: ratio }}
            transition={{ duration: reduced ? 0 : 0.25, ease: 'easeOut' }}
            className={cn(
              'h-full w-full origin-left rounded-full',
              sheet.zone === 'optimal' ? 'bg-success' : sheet.zone === 'over' ? 'bg-destructive' : 'bg-rail-fill',
            )}
          />
        </div>
      </div>

      {sheet.rows.length === 0 ? (
        <div className="rounded-3xl border border-border bg-surface-paper p-6 text-center">
          <p className="type-meta text-muted-foreground">{t('exam.writing.wongojiEmpty')}</p>
        </div>
      ) : (
        <div
          role="region"
          aria-label={t('exam.writing.wongojiAria')}
          tabIndex={0}
          className="overflow-x-auto scrollbar-none rounded-3xl border border-border bg-surface-paper p-4"
        >
          <div className="inline-flex flex-col gap-1.5">
            {sheet.rows.map((row, rowIndex) => {
              const rowEnd = (rowIndex + 1) * WONGOJI_COLS
              return (
                <div key={rowIndex} className="flex items-center gap-2">
                  <div className="flex border-t border-l border-border">
                    {row.map((cell, colIndex) => (
                      <span
                        key={colIndex}
                        lang={cell.kind === 'char' ? 'ko' : undefined}
                        className={cn(
                          'grid size-8 shrink-0 place-items-center border-r border-b border-border type-body text-foreground',
                          cell.kind === 'indent' && 'bg-surface-tint',
                        )}
                      >
                        {cell.text}
                      </span>
                    ))}
                  </div>
                  <span className="w-8 shrink-0 text-right type-meta text-muted-foreground tabular-nums">{rowEnd}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
