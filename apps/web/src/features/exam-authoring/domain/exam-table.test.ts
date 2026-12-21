import { describe, expect, it } from 'vitest'

import { parseTableState } from '@/shared/lib/table-state'

import { EXAMS_TABLE } from './exam-table'

describe('the exams table', () => {
  it('starts with the latest change and takes a state and the whitelisted sorts', () => {
    expect(parseTableState({}, EXAMS_TABLE).sort).toEqual({ key: 'updated', dir: 'desc' })
    expect(parseTableState({ state: 'live', sort: 'title.asc' }, EXAMS_TABLE)).toMatchObject({ filters: { state: 'live' }, sort: { key: 'title', dir: 'asc' } })
    expect(parseTableState({ state: 'old', sort: 'code.asc' }, EXAMS_TABLE)).toMatchObject({ filters: {}, sort: { key: 'updated', dir: 'desc' } })
  })
})
