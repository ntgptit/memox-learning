import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { renderInlineEmphasis } from '../src/core/primitives/index.ts'
import { splitTipTitle } from '../src/series/korean-general/model/tip-title.ts'

afterEach(cleanup)

describe('tip title', () => {
  it('keeps a short label in the pill', () => {
    expect(splitTipTitle('TIPS')).toEqual({ label: 'TIPS' })
    expect(splitTipTitle('Lưu ý khi hội thoại')).toEqual({ label: 'Lưu ý khi hội thoại' })
  })

  it('takes only the label into the pill when a heading follows it', () => {
    expect(splitTipTitle('TIPS: -지 못하다 / -지 않다')).toEqual({ label: 'TIPS', heading: '-지 못하다 / -지 않다' })
  })

  it('makes a long title a heading without a pill', () => {
    const title = '-(으)ㄹ 것 같다 · -(으)ㄹ 모양이다 · -(으)ㄹ 텐데'
    expect(splitTipTitle(title)).toEqual({ heading: title })
  })

  it('does not cut emphasis marks in half', () => {
    expect(splitTipTitle('**참고: 저의 → 제, 나의 → 내**')).toEqual({ heading: '**참고: 저의 → 제, 나의 → 내**' })
  })
})

describe('grammar endings in running text', () => {
  it('keeps the dash with its ending and leaves the text itself unchanged', () => {
    const text = '-ㄴ가 보다 / -은가 보다, **-았/었나** 보다'
    const { container } = render(<p>{renderInlineEmphasis(text)}</p>)
    expect([...container.querySelectorAll('.whitespace-nowrap')].map((el) => el.textContent)).toEqual(['-ㄴ가', '-은가', '-았'])
    expect(container.textContent).toBe('-ㄴ가 보다 / -은가 보다, -았/었나 보다')
  })

  it('leaves ranges and plain dashes alone', () => {
    expect(renderInlineEmphasis('2010-2012년, 월-금 – 휴일')).toBe('2010-2012년, 월-금 – 휴일')
  })
})
