import { useIntl } from 'react-intl'

import { SRS_LEARNED_POSITION, SRS_LEARNING_POSITIONS, SRS_NEW_POSITION, summarizeSrsBox, type SrsBoxPosition } from '@/features/srs'
import { useT } from '@/shared/hooks/use-t'
import { BoxMeter, SectionSurface } from '@/shared/ui'

import { BOX_COUNT_ROWS, type BoxCounts } from '../domain/box-counts'

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)

export function BoxCountRows({ boxes }: { boxes: BoxCounts }) {
  const t = useT()
  const intl = useIntl()
  const nameOf = (position: SrsBoxPosition) => {
    if (position === SRS_LEARNED_POSITION) return t('stats.boxes.learned')
    return position === SRS_NEW_POSITION ? t('stats.boxes.new') : t('stats.boxes.box', { box: position })
  }
  const most = Math.max(1, ...BOX_COUNT_ROWS.map((position) => boxes.byBox[position]))
  return (
    <SectionSurface as="section" slot="stats-boxes-card" aria-labelledby="stats-boxes-title" className="@container flex h-full flex-col gap-6 p-5 md:p-6">
      <div data-part="sec-2/g2/sh" className="flex flex-col gap-1">
        <h2 id="stats-boxes-title" data-part="sec-2/g2/sh/h2" className="type-heading text-foreground">
          {t('stats.boxes.title', { count: boxes.total })}
        </h2>
        <p data-part="sec-2/g2/sh/meta" className="type-meta text-muted-foreground">
          {t('stats.boxes.body', { total: SRS_LEARNING_POSITIONS.length })}
        </p>
      </div>
      <ul data-part="sec-2/g2/mgrid" className="flex flex-col gap-3">
        {BOX_COUNT_ROWS.map((position, index) => {
          const count = boxes.byBox[position]
          const label = nameOf(position)
          const { filledBoxes, totalBoxes, stage } = summarizeSrsBox(position)
          return (
            <li key={position} aria-label={t('stats.boxes.rowCount', { label, count })} className="flex items-center gap-3">
              <span data-part={`sec-2/g2/mgrid/${nth('mastery', index)}`} className="inline-flex shrink-0">
                <BoxMeter filled={filledBoxes} total={totalBoxes} learned={stage === 'learned'} label={label} />
              </span>
              <span aria-hidden="true" data-part={`sec-2/g2/mgrid/${nth('meta', index)}`} className="w-16 shrink-0 type-meta text-muted-foreground">
                {label}
              </span>
              <span aria-hidden="true" data-part={`sec-2/g2/mgrid/${nth('bar', index)}`} className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-rail">
                <span data-part={`sec-2/g2/mgrid/${nth('bar', index)}/i`} className="block h-full rounded-full bg-rail-fill" style={{ width: `${(count / most) * 100}%` }} />
              </span>
              <span aria-hidden="true" data-part={`sec-2/g2/mgrid/${nth('num', index)}`} className="w-10 shrink-0 text-right type-item text-foreground tabular-nums">
                {intl.formatNumber(count)}
              </span>
            </li>
          )
        })}
      </ul>
    </SectionSurface>
  )
}
