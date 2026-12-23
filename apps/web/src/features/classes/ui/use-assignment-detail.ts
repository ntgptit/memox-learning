import { useT } from '@/shared/hooks/use-t'

import type { MyAssignmentRow } from './my-classes-types'

export function useAssignmentDetail(): (row: MyAssignmentRow) => string {
  const t = useT()
  return (row) => {
    const where = row.teacher === null ? row.className : t('class.myClasses.where', { className: row.className, teacher: row.teacher })
    if (row.kind === 'notOpen') return `${where}.`
    const mode = t(row.mode === 'mock' ? 'class.assign.mock' : 'class.assign.practice')
    if (row.attemptsLeft === null) return t('class.myClasses.detail', { where, mode })
    return t('class.myClasses.detailLeft', { where, mode, left: t('class.myClasses.attemptsLeft', { count: row.attemptsLeft }) })
  }
}
