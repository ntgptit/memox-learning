import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { createStaleBuildSignal } from '@/infrastructure/supabase/stale-build'

import { renderWithIntl } from '../../../tests/render'
import { assertScreenContracts } from '../../../tests/ui-contracts'

import { reloadIntoNewBuild } from './reload-latest'
import { StaleBuildNotice } from './stale-build-notice'

describe('StaleBuildNotice', () => {
  it('shows nothing until the server says a function is missing, then blocks with one reload button', async () => {
    const signal = createStaleBuildSignal()
    const reload = vi.fn(async () => undefined)
    renderWithIntl(<StaleBuildNotice signal={signal} reload={reload} />)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    act(() => signal.raise())
    const notice = await screen.findByRole('alertdialog', { name: 'Ứng dụng vừa được cập nhật' })
    assertScreenContracts(notice)
    await userEvent.setup().keyboard('{Escape}')
    expect(notice).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tải lại ngay' }))
    expect(reload).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Đang tải lại…' })).toBeDisabled()
  })
})

describe('reloadIntoNewBuild', () => {
  it('lets the waiting worker take over, then reloads', async () => {
    const listeners: Record<string, () => void> = {}
    const waiting = { state: 'installed', postMessage: vi.fn(() => listeners.controllerchange?.()), addEventListener: vi.fn() }
    const container = {
      getRegistration: async () => ({ update: async () => undefined, installing: null, waiting }),
      addEventListener: (type: string, listener: () => void) => {
        listeners[type] = listener
      },
    } as unknown as ServiceWorkerContainer
    const reload = vi.fn()
    await reloadIntoNewBuild(container, reload)
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('only reloads without a service worker', async () => {
    const reload = vi.fn()
    await reloadIntoNewBuild(undefined, reload)
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
