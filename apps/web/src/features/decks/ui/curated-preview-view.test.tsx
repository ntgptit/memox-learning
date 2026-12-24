import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { CuratedPreviewModel } from '../screens/curated-model'

import { CuratedPreviewView, type CuratedPreviewViewProps } from './curated-preview-view'

const model = (overrides: Partial<CuratedPreviewModel> = {}): CuratedPreviewModel => ({
  id: 'a',
  word: '공항에서',
  wordLang: 'ko',
  title: '공항에서',
  subtitle: 'Ở sân bay',
  pair: 'KO → VI',
  cardCount: 40,
  sourceName: 'MemoX',
  version: 2,
  tags: ['Du lịch'],
  copies: 0,
  olderCopy: false,
  cards: [
    { word: '여권', meaning: 'hộ chiếu' },
    { word: '탑승권', meaning: 'thẻ lên máy bay' },
  ],
  meaningLang: 'vi',
  ...overrides,
})

const preview = (props: Partial<CuratedPreviewViewProps> = {}) =>
  renderWithRouter(
    <CuratedPreviewView status="ready" offline={false} onRetry={vi.fn()} model={model()} copy={{ status: 'idle' }} onAdd={vi.fn()} confirmOpen={false} onConfirmOpenChange={vi.fn()} onConfirmAdd={vi.fn()} {...props} />,
  )

describe('CuratedPreviewView (S21, SCR-C-CURATED-PREVIEW)', () => {
  it('announces loading with framed bento skeletons and keeps the way back (ST-C-CURATED-PREVIEW-LOADING, ACT-C-CURATED-PREVIEW-BACK)', async () => {
    const { container } = await preview({ status: 'loading', model: null })
    const status = screen.getByRole('status')
    expect(status).toBeInTheDocument()
    expect(status).toHaveClass('sr-only', 'type-meta')
    expect(container.querySelectorAll('.bg-surface-raised [data-slot="skeleton"]').length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'Bộ thẻ mẫu' })).toHaveAttribute('href', '/curated')
    assertScreenContracts(container)
  })

  it('says the deck needs a connection and retries (ST-C-CURATED-PREVIEW-ERROR, -OFFLINE)', async () => {
    const onRetry = vi.fn()
    const { container } = await preview({ status: 'error', model: null, offline: true, onRetry })
    expect(screen.getByText('Cần có kết nối mạng. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
    expect(screen.getByRole('alert').parentElement).toHaveClass('bg-surface-raised')
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
    assertScreenContracts(container)
  })

  it('says a withdrawn deck is gone, with a way back (ST-C-CURATED-PREVIEW-NOT-FOUND)', async () => {
    const { container } = await preview({ status: 'not-found', model: null })
    expect(screen.getByText('Không tìm thấy bộ thẻ này')).toBeInTheDocument()
    expect(container.querySelector('.bg-surface-raised [data-slot="empty"]')).not.toBeNull()
    expect(screen.getAllByRole('link', { name: 'Bộ thẻ mẫu' }).every((link) => link.getAttribute('href') === '/curated')).toBe(true)
    assertScreenContracts(container)
  })

  it('draws the stage hero, floating command tray, and bento preview card list (ST-C-CURATED-PREVIEW-LOADED)', async () => {
    const { container } = await preview()
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    expect(container.querySelector('[data-part="band"]')).not.toHaveClass('bg-stage')
    expect(container.querySelector('[data-part="dhead/cvw"]')).toHaveClass('w-48', 'md:w-72', 'lg:w-auto')
    expect(container.querySelector('[data-part="dhead/txt/h1"]')).toHaveClass('text-balance')
    expect(container.querySelector('[data-part="dhead/cl"]')?.parentElement).toHaveClass('bg-surface-raised', 'shadow-popover-elevated')
    expect(container.querySelector('[data-part="sec/rows"]')).toHaveClass('rounded-4xl', 'bg-surface-raised', 'divide-y')
    expect(screen.getByRole('heading', { level: 1, name: '공항에서' })).toHaveAttribute('lang', 'ko')
    expect(screen.getByText('Ở sân bay. 40 thẻ.')).toBeInTheDocument()
    expect(screen.getByText('Nguồn: MemoX')).toBeInTheDocument()
    expect(screen.getByText('Phiên bản 2')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Thẻ (2/40)' })).toBeInTheDocument()
    expect(screen.getByText('hộ chiếu')).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('copies the deck (ACT-C-CURATED-PREVIEW-ADD), locked while it runs (ST-C-CURATED-PREVIEW-SUBMITTING)', async () => {
    const onAdd = vi.fn()
    const { unmount } = await preview({ onAdd })
    await userEvent.click(screen.getByRole('button', { name: 'Thêm vào bộ thẻ của tôi' }))
    expect(onAdd).toHaveBeenCalled()
    unmount()
    await preview({ copy: { status: 'copying' } })
    expect(screen.getByRole('button', { name: 'Đang thêm…' })).toBeDisabled()
  })

  it('opens the copy once made (ST-C-CURATED-PREVIEW-SUCCESS) and says when it failed (-CLONE-FAILED)', async () => {
    const { unmount } = await preview({ copy: { status: 'done', deckId: 'new-1' } })
    expect(screen.getByText(/Đã thêm vào bộ thẻ của bạn/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mở bản sao' })).toHaveAttribute('href', '/decks/new-1')
    unmount()
    await preview({ copy: { status: 'failed' } })
    expect(screen.getByText('Không thêm được bộ thẻ. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
  })

  it('asks before another copy when the learner has one (ST-C-CURATED-PREVIEW-ALREADY-ADDED)', async () => {
    const onConfirmAdd = vi.fn()
    await preview({ model: model({ copies: 1 }), confirmOpen: true, onConfirmAdd })
    expect(screen.getByText('Bạn đã thêm bộ này (1 bản). Bản sao là của riêng bạn.')).toBeInTheDocument()
    const dialog = screen.getByRole('alertdialog', { name: 'Thêm thêm một bản?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm vào bộ thẻ của tôi' }))
    expect(onConfirmAdd).toHaveBeenCalled()
  })
})
