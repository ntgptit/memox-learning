import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Button } from '@/components/ui/button'

import { renderWithIntl } from '../../../tests/render'

import {
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
  ResponsiveOverlayTrigger,
} from './responsive-overlay'

function mockMobileViewport(isMobile: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
    matches: query === '(width < 48rem)' ? isMobile : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

describe('ResponsiveOverlay', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders a centered Dialog with scrollable DialogBody on desktop (>= 48rem)', () => {
    mockMobileViewport(false)
    renderWithIntl(
      <ResponsiveOverlay defaultOpen>
        <ResponsiveOverlayTrigger render={<Button variant="outline" />}>Mở cài đặt</ResponsiveOverlayTrigger>
        <ResponsiveOverlayContent closeLabel="Đóng hộp thoại">
          <ResponsiveOverlayHeader>
            <ResponsiveOverlayTitle>Cài đặt phiên ôn</ResponsiveOverlayTitle>
            <ResponsiveOverlayDescription>Chọn số thẻ tối đa mỗi lượt.</ResponsiveOverlayDescription>
          </ResponsiveOverlayHeader>
          <ResponsiveOverlayBody>
            <p>Nội dung thân hộp thoại</p>
          </ResponsiveOverlayBody>
          <ResponsiveOverlayFooter>
            <ResponsiveOverlayClose render={<Button variant="outline" />}>Huỷ</ResponsiveOverlayClose>
          </ResponsiveOverlayFooter>
        </ResponsiveOverlayContent>
      </ResponsiveOverlay>,
    )

    const content = document.querySelector('[data-slot="dialog-content"]')
    expect(content).not.toBeNull()
    expect(content).toHaveAttribute('data-responsive-overlay', 'dialog')
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull()
    expect(document.querySelector('[data-slot="dialog-title"]')).toHaveTextContent('Cài đặt phiên ôn')
    expect(document.querySelector('[data-slot="dialog-description"]')).toHaveTextContent('Chọn số thẻ tối đa mỗi lượt.')
    expect(document.querySelector('[data-slot="dialog-body"]')).toHaveTextContent('Nội dung thân hộp thoại')
    expect(document.querySelector('[data-slot="dialog-footer"]')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Đóng hộp thoại' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
  })

  it('renders a bottom Sheet with independent SheetBody scroll on mobile (< 48rem)', () => {
    mockMobileViewport(true)
    renderWithIntl(
      <ResponsiveOverlay defaultOpen>
        <ResponsiveOverlayContent closeLabel="Đóng ngăn dưới">
          <ResponsiveOverlayHeader>
            <ResponsiveOverlayTitle>Bộ lọc thẻ</ResponsiveOverlayTitle>
            <ResponsiveOverlayDescription>Lọc theo hộp SRS hiện tại.</ResponsiveOverlayDescription>
          </ResponsiveOverlayHeader>
          <ResponsiveOverlayBody>
            <p>Danh sách bộ lọc</p>
          </ResponsiveOverlayBody>
          <ResponsiveOverlayFooter>
            <ResponsiveOverlayClose render={<Button />}>Áp dụng</ResponsiveOverlayClose>
          </ResponsiveOverlayFooter>
        </ResponsiveOverlayContent>
      </ResponsiveOverlay>,
    )

    const content = document.querySelector('[data-slot="sheet-content"]')
    expect(content).not.toBeNull()
    expect(content).toHaveAttribute('data-side', 'bottom')
    expect(content).toHaveAttribute('data-responsive-overlay', 'sheet')
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull()
    expect(document.querySelector('[data-slot="sheet-title"]')).toHaveTextContent('Bộ lọc thẻ')
    expect(document.querySelector('[data-slot="sheet-description"]')).toHaveTextContent('Lọc theo hộp SRS hiện tại.')
    expect(document.querySelector('[data-slot="sheet-body"]')).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto')
    expect(document.querySelector('[data-slot="sheet-footer"]')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Đóng ngăn dưới' })).toBeInTheDocument()
  })

  it('supports hiding the top-right close button when showCloseButton is false', () => {
    mockMobileViewport(true)
    renderWithIntl(
      <ResponsiveOverlay defaultOpen>
        <ResponsiveOverlayContent showCloseButton={false}>
          <ResponsiveOverlayHeader>
            <ResponsiveOverlayTitle>Chọn chế độ</ResponsiveOverlayTitle>
          </ResponsiveOverlayHeader>
          <ResponsiveOverlayFooter>
            <ResponsiveOverlayClose render={<Button />}>Xong</ResponsiveOverlayClose>
          </ResponsiveOverlayFooter>
        </ResponsiveOverlayContent>
      </ResponsiveOverlay>,
    )

    expect(document.querySelector('[data-slot="sheet-close"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
  })
})
