import { act } from '@testing-library/react'
import { animate } from 'motion'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { CommentSidePanel, GLIDE_SECONDS } from './comment-side-panel'

vi.mock('motion', () => ({ animate: vi.fn() }))

const box = (top: number, height: number) => ({ top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) }) as DOMRect

function placeParagraphs() {
  for (const [id, top] of [['p1', 300], ['p2', 520]] as const) {
    const paragraph = document.createElement('p')
    paragraph.id = id
    paragraph.getBoundingClientRect = () => box(top, 40)
    document.body.append(paragraph)
  }
}

function renderPanel(anchorId: string | null) {
  return renderWithIntl(
    <CommentSidePanel id="panel" label="Bình luận ở đoạn 1" anchorId={anchorId}>
      <p>thread</p>
    </CommentSidePanel>,
  )
}

describe('CommentSidePanel', () => {
  beforeEach(() => {
    vi.mocked(animate).mockClear()
    placeParagraphs()
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.part === 'rlay/cpanel' ? 3000 : 200
    })
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(900)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('opens level with the chosen paragraph without gliding there', () => {
    renderPanel('p1')
    expect(animate).toHaveBeenLastCalledWith(expect.any(HTMLElement), { y: 300 }, expect.objectContaining({ duration: 0 }))
  })

  it('glides beside the next paragraph when another one is chosen', () => {
    const { rerender } = renderPanel('p1')
    act(() => {
      rerender(
        <CommentSidePanel id="panel" label="Bình luận ở đoạn 2" anchorId="p2">
          <p>thread</p>
        </CommentSidePanel>,
      )
    })
    expect(animate).toHaveBeenLastCalledWith(expect.any(HTMLElement), { y: 520 }, expect.objectContaining({ duration: GLIDE_SECONDS }))
  })

  it('lines the comment field up with the chosen paragraph', () => {
    renderWithIntl(
      <CommentSidePanel id="panel" label="Bình luận ở đoạn 2" anchorId="p2">
        <p>Trích đoạn</p>
        <div data-part="rlay/cpanel/field" ref={(field) => { if (field !== null) field.getBoundingClientRect = () => box(150, 80) }} />
      </CommentSidePanel>,
    )
    expect(animate).toHaveBeenLastCalledWith(expect.any(HTMLElement), { y: 370 }, expect.objectContaining({ duration: 0 }))
  })

  it('opens below the reading bar, in view, when it has no paragraph to follow (29.7, chapter words)', () => {
    renderPanel(null)
    expect(animate).toHaveBeenLastCalledWith(expect.any(HTMLElement), { y: 16 }, expect.objectContaining({ duration: 0 }))
  })

  it('moves at once when the reader asks for less motion', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({ matches: query.includes('reduce'), media: query }) as MediaQueryList)
    const { rerender } = renderPanel('p1')
    act(() => {
      rerender(
        <CommentSidePanel id="panel" label="Bình luận ở đoạn 2" anchorId="p2">
          <p>thread</p>
        </CommentSidePanel>,
      )
    })
    expect(animate).toHaveBeenLastCalledWith(expect.any(HTMLElement), { y: 520 }, expect.objectContaining({ duration: 0 }))
  })
})
