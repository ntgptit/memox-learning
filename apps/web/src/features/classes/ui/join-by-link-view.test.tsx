import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { JoinByLinkView, type JoinByLinkViewProps } from './join-by-link-view'

function props(overrides: Partial<JoinByLinkViewProps> = {}): JoinByLinkViewProps {
  return {
    token: 'K7Q2M9XA',
    status: 'ready',
    onRetry: vi.fn(),
    savedName: 'Maya',
    name: '',
    onNameChange: vi.fn(),
    nameError: null,
    formError: null,
    pending: false,
    onJoin: vi.fn(),
    onLater: vi.fn(),
    ...overrides,
  }
}

describe('JoinByLinkView (SCR-C-JOIN-LINK)', () => {
  it('centres the heading over the centred ticket and form card from md up, and keeps it left-aligned on phones', async () => {
    const { container } = await renderWithRouter(<JoinByLinkView {...props()} />)
    const column = screen.getByRole('heading', { level: 1 }).parentElement
    const card = container.querySelector('[data-slot="stage-page-body"] > [data-slot="section-surface"]')
    expect(card).not.toBeNull()
    expect(column).toHaveClass('mx-auto', 'text-left', 'md:items-center', 'md:text-center')
    expect(container.querySelector('[data-part="tk"]')).toHaveClass('mx-auto')
    expect(card).toHaveClass('w-full', 'max-w-140')
    expect(container.querySelector('[data-slot="stage-page-body"]')).toHaveClass('items-center')
  })
})
