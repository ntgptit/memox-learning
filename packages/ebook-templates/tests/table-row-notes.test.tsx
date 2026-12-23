import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { joinBilingualCaption } from '../src/core/blocks/content-blocks.tsx'
import { BookTableRowNote, spansWithRowNotes } from '../src/core/primitives/index.ts'

afterEach(cleanup)

describe('row translations of a table', () => {
  it('stretches a merged label cell over the note rows of its group only', () => {
    expect(spansWithRowNotes([2, 0, 1, 1], ['a', 'b', 'c', undefined])).toEqual([4, 0, 1, 1])
    expect(spansWithRowNotes([3, 0, 0], [undefined, 'b', undefined])).toEqual([4, 0, 0])
    expect(spansWithRowNotes(undefined, ['a'])).toBeUndefined()
  })

  it('spans every column the merged label cells leave free', () => {
    const colSpanOf = (rowIdx: number) => {
      const { container } = render(
        <table>
          <tbody>
            <BookTableRowNote note="dịch" rowIdx={rowIdx} columnCount={4} firstCellSpans={[2, 0, 1]} secondCellSpans={[2, 0, 1]} rowClassName="" cellClassName="" />
          </tbody>
        </table>,
      )
      return container.querySelector('td')?.colSpan
    }
    expect([0, 1, 2].map(colSpanOf)).toEqual([2, 2, 4])
  })
})

describe('bilingual captions', () => {
  it('prints a circled marker once', () => {
    expect(joinBilingualCaption('ⓐ', 'ⓐ Bánh')).toBe('ⓐ Bánh')
    expect(joinBilingualCaption('ⓐ 떡', 'ⓐ Bánh')).toBe('ⓐ 떡 · Bánh')
    expect(joinBilingualCaption('ⓐ 떡', 'Bánh')).toBe('ⓐ 떡 · Bánh')
    expect(joinBilingualCaption('떡', undefined)).toBe('떡')
  })
})
