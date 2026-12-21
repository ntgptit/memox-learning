import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { PushDeviceSync } from './push-device-sync'

const sync = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }))
vi.mock('@/infrastructure/push/push-device-sync', () => ({
  startPushDeviceSync: (deps: unknown) => {
    sync.start(deps)
    return sync.stop
  },
}))

describe('PushDeviceSync', () => {
  it('keeps one push registration loop per signed-in account', () => {
    const { rerender, unmount, container } = renderWithIntl(<PushDeviceSync ownerId="first" />)
    expect(container).toBeEmptyDOMElement()
    expect(sync.start).toHaveBeenCalledOnce()
    expect(sync.start.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ registration: expect.anything(), onResume: expect.any(Function), onSubscriptionChange: expect.any(Function) }))
    rerender(<PushDeviceSync ownerId="second" />)
    expect(sync.stop).toHaveBeenCalledOnce()
    expect(sync.start).toHaveBeenCalledTimes(2)
    unmount()
    expect(sync.stop).toHaveBeenCalledTimes(2)
  })
})
