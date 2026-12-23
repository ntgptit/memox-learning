import { describe, expect, it } from 'vitest'

import { isCalendarTable, sizeOfTexts, tableColumns } from '../src/core/primitives/index.ts'

describe('stacked table columns', () => {
  it('gives a column the room its longest cell needs', () => {
    expect(sizeOfTexts(['6.29', ''])).toBe('short')
    expect(sizeOfTexts(['860,000명'])).toBe('half')
    expect(sizeOfTexts(['3', '수업 시간에 전화를 받으면 안 돼요.'])).toBe('long')
  })

  it('labels a cell with its column group and header, without emphasis marks', () => {
    const columns = tableColumns(['지역', '__방문객__', '숙박'], () => 'short', [{ label: '', span: 1 }, { label: '작년', span: 2 }])
    expect(columns.map((column) => column.label)).toEqual(['지역', '작년 · 방문객', '작년 · 숙박'])
  })

  it('treats only a full week of days as a calendar', () => {
    expect(isCalendarTable(['일', '월', '화', '수', '목', '금', '토'])).toBe(true)
    expect(isCalendarTable(['구분', '월', '화', '수', '목', '금', '토'])).toBe(false)
  })
})
