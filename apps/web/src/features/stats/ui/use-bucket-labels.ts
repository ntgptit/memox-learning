import { parseISO } from 'date-fns/parseISO'
import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'

import type { StatsChartColumn } from '../screens/stats-model'

export interface BucketLabel {
  axis: string
  description: string
}

export function useBucketLabels(unit: 'day' | 'week', columns: readonly StatsChartColumn[]): BucketLabel[] {
  const t = useT()
  const intl = useIntl()
  const short = (day: string) => intl.formatDate(parseISO(day), { day: 'numeric', month: 'numeric' })
  return columns.map((column) => {
    const start = parseISO(column.start)
    if (unit === 'day') {
      return {
        axis: String(start.getDate()),
        description: t('stats.chart.day', { weekday: t('stats.calendar.weekday', { weekday: String(start.getDay()) }), date: short(column.start), minutes: column.minutes }),
      }
    }
    return { axis: short(column.start), description: t('stats.chart.week', { from: short(column.start), to: short(column.end), minutes: column.minutes }) }
  })
}

export function useShortDate(): (day: string) => string {
  const intl = useIntl()
  return (day: string) => (day === '' ? '' : intl.formatDate(parseISO(day), { day: 'numeric', month: 'numeric' }))
}
