import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { IntlProvider } from 'react-intl'
import { beforeEach, describe, expect, it } from 'vitest'

import { useExplanationLanguage } from './use-explanation-language'

const LANGUAGES = [
  { languageId: 4, code: 'en', name: 'English', position: 1 },
  { languageId: 2, code: 'vi', name: 'Tiếng Việt', position: 2 },
]

const wrapper = ({ children }: { children: ReactNode }) => (
  <IntlProvider locale="vi" onError={() => undefined}>
    {children}
  </IntlProvider>
)

const open = (ebookId: string) =>
  renderHook(({ id }) => useExplanationLanguage(id, LANGUAGES), { wrapper, initialProps: { id: ebookId } })

describe('useExplanationLanguage', () => {
  beforeEach(() => window.localStorage.clear())

  it('starts with the interface language', () => {
    expect(open('book-a').result.current.selectedLanguageId).toBe(2)
  })

  it('keeps a language saved by an earlier version of the app', () => {
    window.localStorage.setItem('memox.ebook.lang.book-a', '4')
    expect(open('book-a').result.current.selectedLanguageId).toBe(4)
  })

  it('remembers the pick for that book only', () => {
    const { result, rerender } = open('book-a')
    act(() => result.current.onSelectLanguage(4))
    expect(result.current.selectedLanguageId).toBe(4)
    rerender({ id: 'book-b' })
    expect(result.current.selectedLanguageId).toBe(2)
    expect(open('book-a').result.current.selectedLanguageId).toBe(4)
  })
})
