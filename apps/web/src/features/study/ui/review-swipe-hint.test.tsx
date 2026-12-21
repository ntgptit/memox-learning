import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { ReviewSwipeHint } from './review-swipe-hint'

describe('ReviewSwipeHint (ST-C-LEARN-SWIPE-HINT)', () => {
  it('is a layer named by the navigation hint, with no visible words', async () => {
    renderWithIntl(<ReviewSwipeHint open onDismiss={vi.fn()} />)
    const layer = await screen.findByRole('dialog', { name: /Vuốt sang trái hoặc phải để chuyển thẻ/ })
    expect(layer.textContent?.replace(/Vuốt sang trái.*$/, '')).toBe('')
  })

  it('closes on any key, swallowing it so no page turns', async () => {
    const onDismiss = vi.fn()
    const turned = vi.fn()
    window.addEventListener('keydown', turned)
    renderWithIntl(<ReviewSwipeHint open onDismiss={onDismiss} />)
    await screen.findByRole('dialog')
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(onDismiss).toHaveBeenCalled()
    expect(turned).not.toHaveBeenCalled()
    window.removeEventListener('keydown', turned)
  })

  it('closes on any tap', async () => {
    const onDismiss = vi.fn()
    renderWithIntl(<ReviewSwipeHint open onDismiss={onDismiss} />)
    fireEvent.pointerDown(await screen.findByRole('dialog'))
    expect(onDismiss).toHaveBeenCalled()
  })

  it('draws nothing once seen', () => {
    renderWithIntl(<ReviewSwipeHint open={false} onDismiss={vi.fn()} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
