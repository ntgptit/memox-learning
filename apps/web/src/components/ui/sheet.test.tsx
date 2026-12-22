import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from './sheet'
import { Tooltip, TooltipContent, TooltipProvider } from './tooltip'

describe('Sheet typography roles and virtual-keyboard-safe bottom layout', () => {
  it('uses scale B type-* roles and caps bottom sheets to --vvh with an independently scrolling body', () => {
    renderWithIntl(
      <Sheet open>
        <SheetContent side="bottom" closeLabel="Đóng">
          <SheetHeader>
            <SheetTitle>Bộ lọc bộ thẻ</SheetTitle>
            <SheetDescription>Chọn cặp ngôn ngữ và trạng thái ôn.</SheetDescription>
          </SheetHeader>
          <SheetBody>
            <div>Nội dung lọc</div>
          </SheetBody>
          <SheetFooter>
            <div>Hành động</div>
          </SheetFooter>
        </SheetContent>
      </Sheet>,
    )

    const popup = document.body.querySelector('[data-slot="sheet-content"]')!
    expect(popup).toHaveClass('type-body')
    expect(popup).not.toHaveClass('text-sm')
    expect(popup.className).toContain('data-[side=bottom]:max-h-[min(85dvh,calc(var(--vvh,100dvh)-2rem))]')

    const title = screen.getByText('Bộ lọc bộ thẻ')
    expect(title).toHaveClass('type-heading')
    expect(title).not.toHaveClass('text-base', 'font-medium')

    const description = screen.getByText('Chọn cặp ngôn ngữ và trạng thái ôn.')
    expect(description).toHaveClass('type-meta')
    expect(description).not.toHaveClass('text-sm')

    const body = document.body.querySelector('[data-slot="sheet-body"]')!
    expect(body).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto')
  })

  it('renders TooltipContent with type-meta and a 4 px grid min-h-8 box instead of bare text-xs', () => {
    renderWithIntl(
      <TooltipProvider>
        <Tooltip open>
          <TooltipContent>Nghe phát âm</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    )
    const tip = document.body.querySelector('[data-slot="tooltip-content"]')!
    expect(tip).toHaveClass('type-meta', 'min-h-8', 'py-1')
    expect(tip).not.toHaveClass('text-xs')
  })
})
