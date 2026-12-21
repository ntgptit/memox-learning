import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { ObjectCompact } from './object-compact'
import { StoryBook } from './story-book'

describe('ObjectCompact (M24 r2 P6)', () => {
  it('draws a wide object smaller on a phone with its layout box (zoom), as wide as its frame, and leaves it whole from md up', () => {
    const { container } = renderWithIntl(<ObjectCompact><span>card</span></ObjectCompact>)
    const box = container.querySelector('[data-slot="object-compact"]')
    expect(box).toHaveAttribute('data-fit', 'wide')
    expect(box).toHaveClass('max-md:zoom-compact-wide', 'max-md:w-full', 'shrink-0')
    expect(box?.className).not.toMatch(/(^|\s)(md:|xl:)?zoom-/)
  })

  it('draws a smaller copy for the card of a row', () => {
    const { container } = renderWithIntl(<ObjectCompact fit="small"><span>sheet</span></ObjectCompact>)
    expect(container.querySelector('[data-slot="object-compact"]')).toHaveClass('max-md:zoom-compact-small', 'max-md:w-full')
  })

  it('draws an upright book at its own compact zoom, and is decorative (the words beside it say the same)', () => {
    const { container, queryByRole } = renderWithIntl(
      <ObjectCompact fit="upright">
        <StoryBook title="강릉행 기차표" titleLang="ko" level="Sơ cấp 2" />
      </ObjectCompact>,
    )
    const box = container.querySelector('[data-slot="object-compact"]')
    expect(box).toHaveClass('max-md:zoom-compact-upright')
    expect(box).not.toHaveClass('max-md:w-full')
    expect(box).toHaveAttribute('aria-hidden', 'true')
    expect(queryByRole('img', { name: '강릉행 기차표' })).toBeNull()
  })
})
