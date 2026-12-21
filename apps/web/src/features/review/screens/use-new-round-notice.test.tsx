import { act, renderHook, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { useToast, useToasts } from '@/shared/hooks/use-toast'

import { renderWithIntl } from '../../../../tests/render'

import { useNewRoundFailedNotice } from './use-new-round-notice'

function Probe({ failed }: { failed: boolean }) {
  useNewRoundFailedNotice(failed)
  const toasts = useToasts()
  return (
    <ul>
      {toasts.map((toast) => (
        <li key={toast.id} data-type={toast.type}>
          {toast.title}
        </li>
      ))}
    </ul>
  )
}

describe('useNewRoundFailedNotice (ST-C-REVIEW-NEW-ROUND-FAILED)', () => {
  afterEach(() => {
    const toast = renderHook(() => useToast()).result.current
    act(() => toast.close('review-new-round-failed'))
  })

  it('says nothing while the new round has not failed', () => {
    renderWithIntl(<Probe failed={false} />)
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })

  it('shows one error toast with review.newRoundFailed when it fails', () => {
    const { rerender } = renderWithIntl(<Probe failed />)
    rerender(<Probe failed />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(items[0]).toHaveTextContent('Chưa bắt đầu được vòng mới. Vui lòng thử lại.')
    expect(items[0]).toHaveAttribute('data-type', 'error')
  })
})
