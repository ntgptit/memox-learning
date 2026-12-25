import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { StageNotice } from './stage-notice'

const band = (container: HTMLElement) => container.querySelector('[data-part="band"]')

describe('StageNotice', () => {
  it('is one dark block of the hub shape, named by its title, with the tone of its area', () => {
    const { container } = renderWithIntl(<StageNotice tone="class" title="Bạn chưa ở lớp nào" body="Nhập mã lớp." />)
    const block = screen.getByRole('region', { name: 'Bạn chưa ở lớp nào' })
    expect(block).toBe(band(container))
    expect(block).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-class', 'rounded-4xl')
    expect(block.parentElement).toHaveClass('shadow-paper-lift')
    expect(screen.getByRole('heading', { level: 2, name: 'Bạn chưa ở lớp nào' })).toBeInTheDocument()
    expect(block).toHaveTextContent('Nhập mã lớp.')
  })

  it('gives the words the whole block when it has no picture and no action', () => {
    const { container } = renderWithIntl(<StageNotice title="Đã đọc hết" body="Sẽ có thêm." />)
    expect(screen.getByRole('heading')).toHaveClass('col-span-2', 'px-5')
    expect(screen.getByText('Sẽ có thêm.').parentElement).toHaveClass('col-span-2', 'px-5', 'pb-5')
    expect(container.querySelector('[data-part="band/scl"]')).toBeNull()
    expect(container.querySelector('[data-part="band/foot"]')).toBeNull()
  })

  it('keeps its picture whole inside the block and out of the reading order, and hides it at the largest text size', () => {
    const { container } = renderWithIntl(<StageNotice title="Trống" body="Chưa có gì." illustration="ST-C-MY-CLASSES-EMPTY" action={<a href="/x">Mở</a>} />)
    const figure = container.querySelector('[data-part="band/scl"]')
    expect(figure).toHaveAttribute('aria-hidden', 'true')
    expect(figure).toHaveClass('self-center', 'pr-5', 'large-type:hidden')
    expect(figure!.querySelector('[data-slot="cover-illustration"][data-key="19"]')).not.toBeNull()
    expect(band(container)).toContainElement(screen.getByRole('link', { name: 'Mở' }))
  })

  it('gives a short title the whole width on a phone, with the picture beside the sentence and not beside the title (defect 2026-12-24-short-title-wraps-beside-picture-in-notice)', () => {
    const { container } = renderWithIntl(<StageNotice title="Chưa có bộ thẻ nào" body="Tạo bộ đầu tiên." illustration="ST-C-MY-CLASSES-EMPTY" />)
    expect(screen.getByRole('heading')).toHaveClass('col-span-2', 'md:col-span-1')
    expect(container.querySelector('[data-part="band/scl"]')).toHaveClass('row-start-2', 'md:row-start-1', 'md:row-span-3')
    expect(screen.getByText('Tạo bộ đầu tiên.').parentElement).not.toHaveClass('col-span-2')
  })

  it('keeps title, sentence and action in one column from top to bottom when the large text size hides the picture (defect 2026-12-24-notice-sentence-jumps-beside-title-when-picture-hides)', () => {
    const { container } = renderWithIntl(<StageNotice title="Chưa có bài học nào" body="Bạn có thể học thẻ của mình." illustration="ST-C-MY-CLASSES-EMPTY" action={<a href="/x">Mở</a>} />)
    expect(screen.getByRole('heading')).toHaveClass('col-start-1', 'row-start-1', 'md:large-type:col-span-2')
    expect(screen.getByText('Bạn có thể học thẻ của mình.').parentElement).toHaveClass('col-start-1', 'row-start-2')
    expect(container.querySelector('[data-part="band/foot"]')).toHaveClass('row-start-3')
  })

  it('announces a failed read as an error block and offers one filled button to try again', async () => {
    const onRetry = vi.fn()
    const { container } = renderWithIntl(<StageNotice kind="error" title="Không tải được" body="Thử lại sau." onRetry={onRetry} />)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveAttribute('data-state', 'error')
    expect(alert).toContainElement(band(container) as HTMLElement)
    expect(container.querySelector('[data-part="band/scl"] svg')).not.toBeNull()
    const retry = screen.getByRole('button', { name: 'Thử lại' })
    expect(retry).toHaveAttribute('data-primary-action')
    expect(retry).toHaveClass('bg-primary', 'w-full', 'md:w-auto')
    await userEvent.click(retry)
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('says a missing connection as a status, not as an error', () => {
    renderWithIntl(<StageNotice kind="offline" title="Cần có mạng" body="Bạn đang ngoại tuyến." onRetry={() => {}} />)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('status')).not.toHaveAttribute('data-state', 'error')
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  })

  it('can carry the heading of the page', () => {
    renderWithIntl(<StageNotice heading="h1" kind="error" title="Không đọc được" body="Tải lại." onRetry={() => {}} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Không đọc được' })).toBeInTheDocument()
  })
})
