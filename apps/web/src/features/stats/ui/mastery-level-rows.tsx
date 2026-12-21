import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { MasteryMeter } from '@/shared/ui'

import { MASTERY_LEVEL_ROWS, type MasteryCounts } from '../domain/mastery-counts'

import { STATS_BENTO_CARD } from './stats-blocks'

const nth = (name: string, index: number) => (index === 0 ? name : `${name}-${index + 1}`)

export function MasteryLevelRows({ mastery }: { mastery: MasteryCounts }) {
  const t = useT()
  const intl = useIntl()
  const most = Math.max(1, ...MASTERY_LEVEL_ROWS.map((steps) => mastery.bySteps[steps]))
  return (
    <section aria-labelledby="stats-mastery-title" className={cn(STATS_BENTO_CARD, 'flex h-full min-w-0 flex-col gap-6')}>
      <div data-part="sec-2/g2/sh" className="flex flex-col gap-1">
        <h2 id="stats-mastery-title" data-part="sec-2/g2/sh/h2" className="type-heading text-foreground">
          {t('stats.mastery.title', { count: mastery.total })}
        </h2>
        <p data-part="sec-2/g2/sh/meta" className="type-meta text-muted-foreground">
          {t('stats.mastery.body')}
        </p>
      </div>
      <ul data-part="sec-2/g2/mgrid" className="flex flex-col gap-3">
        {MASTERY_LEVEL_ROWS.map((steps, index) => {
          const count = mastery.bySteps[steps]
          const label = t('stats.mastery.row', { steps })
          return (
            <li key={steps} aria-label={t('stats.mastery.rowCount', { label, count })} className="flex items-center gap-3">
              <span data-part={`sec-2/g2/mgrid/${nth('mastery', index)}`} className="inline-flex shrink-0">
                <MasteryMeter steps={steps} label={label} />
              </span>
              <span aria-hidden="true" data-part={`sec-2/g2/mgrid/${nth('meta', index)}`} className="w-14 shrink-0 type-meta text-muted-foreground">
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
    </section>
  )
}
