import { act, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { Toaster } from '@/components/ui/toast'
import { resetToasts, useToast, type AppToast } from '@/shared/hooks/use-toast'

import { renderWithIntl } from '../../../tests/render'

import { ToastBridge } from './toast-bridge'

function renderBridge(): AppToast {
  renderWithIntl(
    <Toaster closeLabel="Đóng" viewportLabel="Thông báo">
      <ToastBridge />
    </Toaster>,
  )
  return renderHook(() => useToast()).result.current
}

describe('ToastBridge', () => {
  afterEach(() => act(() => resetToasts()))

  it('draws a toast queued by a hook, and takes it away when the queue closes it', async () => {
    const queue = renderBridge()
    act(() => void queue.add({ id: 'saved', title: 'Đã lưu bộ thẻ', description: 'Mọi thay đổi đã lên máy chủ.' }))
    expect(await screen.findByText('Đã lưu bộ thẻ')).toBeInTheDocument()
    expect(screen.getByText('Mọi thay đổi đã lên máy chủ.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Thông báo' })).toBeInTheDocument()
    act(() => queue.close('saved'))
    await waitFor(() => expect(screen.queryByText('Đã lưu bộ thẻ')).not.toBeInTheDocument())
  })

  it('takes a toast the learner dismisses out of the queue too', async () => {
    const user = userEvent.setup()
    let closed = 0
    const queue = renderBridge()
    act(() => void queue.add({ id: 'offline', title: 'Đang ngoại tuyến', type: 'error', onClose: () => (closed += 1) }))
    await screen.findByText('Đang ngoại tuyến')
    const close = await screen.findByLabelText('Đóng', { selector: 'button' })
    await user.click(close)
    await waitFor(() => expect(closed).toBe(1))
  })
})
