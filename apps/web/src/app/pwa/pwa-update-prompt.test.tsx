import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { TestToasts } from '../../../tests/toast'
import { renderWithIntl } from '../../../tests/render'
import { assertScreenContracts } from '../../../tests/ui-contracts'

import { PwaUpdatePrompt, RELOAD_FALLBACK_MS, type PwaRegistration } from './pwa-update-prompt'

function fakeRegistration(initial: { needRefresh?: boolean; offlineReady?: boolean }, updateServiceWorker = vi.fn(async () => undefined)) {
  function useRegistration(): PwaRegistration {
    const [needRefresh, setNeedRefresh] = useState(initial.needRefresh ?? false)
    const [offlineReady, setOfflineReady] = useState(initial.offlineReady ?? false)
    return { needRefresh: [needRefresh, setNeedRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker }
  }
  return { useRegistration, updateServiceWorker }
}

function renderPrompt(useRegistration: () => PwaRegistration, reload?: () => Promise<void>) {
  return renderWithIntl(
    <TestToasts>
      <PwaUpdatePrompt useRegistration={useRegistration} reload={reload} />
    </TestToasts>,
  )
}

describe('PwaUpdatePrompt', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('offers a reload for a waiting version, once, and activates it only when asked', async () => {
    const user = userEvent.setup()
    const { useRegistration, updateServiceWorker } = fakeRegistration({ needRefresh: true })
    renderPrompt(useRegistration)

    expect(await screen.findByText('Đã có phiên bản mới')).toBeInTheDocument()
    assertScreenContracts(document.body)
    expect(screen.getAllByText('Đã có phiên bản mới')).toHaveLength(1)
    expect(updateServiceWorker).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Tải lại', hidden: true }))
    expect(updateServiceWorker).toHaveBeenCalledWith(true)
  })

  it('keeps the current version when the notice is closed', async () => {
    const user = userEvent.setup()
    const { useRegistration, updateServiceWorker } = fakeRegistration({ needRefresh: true })
    renderPrompt(useRegistration)
    await screen.findByText('Đã có phiên bản mới')
    await user.click(screen.getByLabelText('Dismiss notification'))
    await waitFor(() => {
      expect(screen.queryByText('Đã có phiên bản mới')).not.toBeInTheDocument()
    })
    expect(updateServiceWorker).not.toHaveBeenCalled()
  })

  it('says when the app first works offline, and shows nothing otherwise', async () => {
    const { useRegistration } = fakeRegistration({ offlineReady: true })
    renderPrompt(useRegistration)
    expect(await screen.findByText('MemoX đã sẵn sàng dùng khi không có mạng.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tải lại' })).not.toBeInTheDocument()
  })

  it('falls back to reloadIntoNewBuild when updateServiceWorker does not trigger a reload, and ignores duplicate clicks', async () => {
    vi.useFakeTimers()
    const reload = vi.fn(async () => undefined)
    const { useRegistration, updateServiceWorker } = fakeRegistration({ needRefresh: true })
    renderPrompt(useRegistration, reload)

    const button = screen.getByRole('button', { name: 'Tải lại', hidden: true })
    fireEvent.click(button)
    fireEvent.click(button)

    expect(updateServiceWorker).toHaveBeenCalledTimes(1)
    expect(reload).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(RELOAD_FALLBACK_MS)
    })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('falls back to reload immediately when updateServiceWorker rejects', async () => {
    const reload = vi.fn(async () => undefined)
    const updateServiceWorker = vi.fn(async () => {
      throw new Error('sw failed')
    })
    const { useRegistration } = fakeRegistration({ needRefresh: true }, updateServiceWorker)
    renderPrompt(useRegistration, reload)

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Tải lại', hidden: true }))
    await waitFor(() => {
      expect(reload).toHaveBeenCalledTimes(1)
    })
  })
})
