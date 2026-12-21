import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'

import type { DueOf } from '../domain/my-classes-page'

export interface DueWords {
  chip: (due: DueOf, withDate?: boolean) => string
  before: (due: DueOf) => string | null
  tile: (at: string) => { day: string; month: string }
}

export function useDueWords(): DueWords {
  const t = useT()
  const { formatDate, formatTime, locale } = useIntl()
  const date = (at: string) => formatDate(at, { day: 'numeric', month: 'numeric' })
  const time = (at: string) => formatTime(at, { hour: '2-digit', minute: '2-digit' })
  const weekday = (at: string) => {
    const name = formatDate(at, { weekday: 'long' })
    return locale.startsWith('vi') ? name.charAt(0).toLocaleLowerCase('vi') + name.slice(1) : name
  }
  const chip = (due: DueOf, withDate = false): string => {
    switch (due.kind) {
      case 'none':
        return t('class.myClasses.due.none')
      case 'opens':
        return t('class.myClasses.due.opens', { time: time(due.at), date: date(due.at) })
      case 'overdue':
        return t('class.myClasses.due.overdue', { date: date(due.at) })
      case 'today':
        return t('class.myClasses.due.today', { time: time(due.at) })
      case 'weekday':
        return withDate ? t('class.myClasses.due.weekdayDate', { weekday: weekday(due.at), date: date(due.at) }) : t('class.myClasses.due.weekday', { weekday: weekday(due.at) })
      case 'date':
        return t('class.myClasses.due.date', { date: date(due.at) })
    }
  }
  const before = (due: DueOf): string | null => {
    if (due.kind === 'today') return t('class.mine.before.today', { time: time(due.at) })
    if (due.kind === 'weekday') return t('class.mine.before.weekday', { weekday: weekday(due.at) })
    if (due.kind === 'date') return t('class.mine.before.date', { date: date(due.at) })
    return null
  }
  const tile = (at: string) => ({ day: formatDate(at, { day: 'numeric' }), month: t('class.myClasses.tile.month', { month: new Date(at).getMonth() + 1 }) })
  return { chip, before, tile }
}
