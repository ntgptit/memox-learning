import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { SessionEmpty, SessionLoading } from './session-states'

describe('SessionLoading (ST-C-LEARN-LOADING, ST-C-REVIEW-LOADING, ST-C-AUTOPLAY-OPENING)', () => {
  it('announces the wait inside a raised surface and stays busy until the session is open', () => {
    renderWithIntl(<SessionLoading />)
    const status = screen.getByRole('status', { name: 'Đang tải…' })
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(status.parentElement).toHaveClass('bg-surface-raised', 'shadow-card-rest')
  })
})

describe('SessionEmpty', () => {
  it('frames the empty state in a raised surface and invokes its button action', () => {
    const onAction = vi.fn()
    renderWithIntl(<SessionEmpty title="Hết thẻ cần ôn" body="Quay lại sau nhé." action={{ label: 'Quay lại', onClick: onAction }} />)
    expect(screen.getByText('Hết thẻ cần ôn').closest('[data-slot="empty"]')?.parentElement).toHaveClass('bg-surface-raised', 'shadow-card-rest')
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }))
    expect(onAction).toHaveBeenCalledTimes(1)
  })
})
