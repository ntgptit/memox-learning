import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { MESSAGES, type AppLocale } from '@/l10n/messages'

import { useDueWords } from './use-due-words'

const wrapper = (locale: AppLocale) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <IntlProvider locale={locale} messages={MESSAGES[locale]} timeZone="Asia/Ho_Chi_Minh">
        {children}
      </IntlProvider>
    )
  }

describe('useDueWords', () => {
  it('words each due kind, a weekday in lower case mid-sentence in Vietnamese', () => {
    const { result } = renderHook(() => useDueWords(), { wrapper: wrapper('vi') })
    const friday = '2026-12-11T14:00:00Z'
    expect(result.current.chip({ kind: 'weekday', at: friday })).toBe('Hạn thứ Sáu')
    expect(result.current.chip({ kind: 'weekday', at: friday }, true)).toBe('Hạn thứ Sáu, 11/12')
    expect(result.current.chip({ kind: 'today', at: friday })).toBe('Hạn 21:00 hôm nay')
    expect(result.current.chip({ kind: 'opens', at: '2026-12-14T01:00:00Z' })).toBe('Mở lúc 08:00, 14/12')
    expect(result.current.chip({ kind: 'none' })).toBe('Không hạn')
    expect(result.current.tile(friday)).toEqual({ day: '11', month: 'Th12' })
    expect(result.current.before({ kind: 'today', at: friday })).toBe('trước 21:00 hôm nay')
    expect(result.current.before({ kind: 'weekday', at: friday })).toBe('trước thứ Sáu')
    expect(result.current.before({ kind: 'overdue', at: friday })).toBeNull()
  })

  it('keeps the weekday as Intl writes it in English', () => {
    const { result } = renderHook(() => useDueWords(), { wrapper: wrapper('en') })
    expect(result.current.chip({ kind: 'weekday', at: '2026-12-11T14:00:00Z' })).toMatch(/Friday/)
    expect(result.current.tile('2026-12-11T14:00:00Z')).toEqual({ day: '11', month: 'Dec' })
  })
})
