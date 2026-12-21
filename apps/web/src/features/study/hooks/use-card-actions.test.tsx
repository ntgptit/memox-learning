// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SqlDatabase } from '@/shared/lib/sql-database'

const setExcluded = vi.fn()
vi.mock('@/features/srs', () => ({ ProgressMaintenanceRepository: class { setExcluded = setExcluded } }))
const add = vi.fn()
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add }) }))

import { IntlProvider } from 'react-intl'

import { MESSAGES } from '@/l10n/messages'

import type { SessionCard } from '../domain/session-card'
import { useCardActions } from './use-card-actions'

const wrapper = ({ children }: { children: ReactNode }) => (
  <IntlProvider locale="vi" messages={MESSAGES.vi}>
    {children}
  </IntlProvider>
)
const face = (text: string, extra: { transcription?: string } = {}) => ({ text, lang: 'en', dir: 'ltr' as const, languageLabel: 'EN', ...extra })
const card: SessionCard = { cardId: 'c1', front: face('meticulous', { transcription: '/mə/' }), back: face('tỉ mỉ') }
const database = {} as SqlDatabase

beforeEach(() => {
  setExcluded.mockReset().mockResolvedValue(undefined)
  add.mockReset()
})

describe('useCardActions.setHidden (AC-D9..D12)', () => {
  it('hides the card, reports it and offers an undo that restores exactly that card', async () => {
    const changed = vi.fn()
    const { result } = renderHook(() => useCardActions(database), { wrapper })
    result.current.setHidden(card, true, changed)
    await vi.waitFor(() => expect(add).toHaveBeenCalledTimes(1))
    expect(setExcluded).toHaveBeenCalledWith(['c1'], true)
    expect(changed).toHaveBeenCalledWith('c1', true)
    const toast = add.mock.calls[0]![0] as { actionProps: { children: string; onClick: () => void } }
    expect(toast.actionProps.children).toBe('Hoàn tác')
    toast.actionProps.onClick()
    await vi.waitFor(() => expect(changed).toHaveBeenCalledWith('c1', false))
    expect(setExcluded).toHaveBeenLastCalledWith(['c1'], false)
    expect(add).toHaveBeenCalledTimes(1)
  })

  it('shows the card again with an undo that hides it (AC-D11)', async () => {
    const changed = vi.fn()
    const { result } = renderHook(() => useCardActions(database), { wrapper })
    result.current.setHidden(card, false, changed)
    await vi.waitFor(() => expect(add).toHaveBeenCalledTimes(1))
    expect(setExcluded).toHaveBeenCalledWith(['c1'], false)
    ;(add.mock.calls[0]![0] as { actionProps: { onClick: () => void } }).actionProps.onClick()
    await vi.waitFor(() => expect(setExcluded).toHaveBeenLastCalledWith(['c1'], true))
  })

  it('answers a failed write with an error toast without an undo button (AC-D12)', async () => {
    setExcluded.mockRejectedValue(new Error('db'))
    const changed = vi.fn()
    const { result } = renderHook(() => useCardActions(database), { wrapper })
    result.current.setHidden(card, true, changed)
    await vi.waitFor(() => expect(add).toHaveBeenCalledTimes(1))
    expect(add.mock.calls[0]![0]).toMatchObject({ type: 'error' })
    expect(add.mock.calls[0]![0]).not.toHaveProperty('actionProps')
    expect(changed).not.toHaveBeenCalled()
  })
})

describe('useCardActions.copyWord (AC-F4)', () => {
  it('copies word(transcription) and meaning on two lines with a comma, then toasts', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    const { result } = renderHook(() => useCardActions(database), { wrapper })
    result.current.copyWord(card)
    await vi.waitFor(() => expect(add).toHaveBeenCalled())
    expect(writeText).toHaveBeenCalledWith('meticulous(/mə/),\ntỉ mỉ')
  })

  it('copies through the copy command where the browser refuses the clipboard API, and still says it copied', async () => {
    const writeText = vi.fn().mockRejectedValue(new DOMException('refused', 'NotAllowedError'))
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    let copied = ''
    const execCommand = vi.fn(() => {
      const event = new Event('copy', { cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: { setData: (_: string, text: string) => (copied = text) } })
      window.dispatchEvent(event)
      return true
    })
    Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand })
    const { result } = renderHook(() => useCardActions(database), { wrapper })
    result.current.copyWord(card)
    await vi.waitFor(() => expect(add).toHaveBeenCalled())
    expect(execCommand).toHaveBeenCalledWith('copy')
    expect(copied).toBe('meticulous(/mə/),\ntỉ mỉ')
    expect(add.mock.calls[0]![0]).toMatchObject({ type: 'success' })
  })

  it('answers a copy the browser refuses with an error toast', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('no')) } })
    const { result } = renderHook(() => useCardActions(database), { wrapper })
    result.current.copy(card)
    await vi.waitFor(() => expect(add).toHaveBeenCalled())
    expect(add.mock.calls[0]![0]).toMatchObject({ type: 'error' })
  })
})
