// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { stickyInset } from './sticky-inset'

function addBar(side: string, top: number, height: number) {
  const bar = document.createElement('header')
  bar.setAttribute('data-slot', 'sticky-bar')
  bar.setAttribute('data-side', side)
  bar.getBoundingClientRect = () => new DOMRect(0, top, 300, height)
  document.body.append(bar)
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('stickyInset', () => {
  it('measures the bar held at the top of the screen', () => {
    addBar('top', 0, 56)
    addBar('bottom', 700, 80)
    expect(stickyInset()).toBe(56)
  })

  it('is zero without a bar, and for one still further down the page', () => {
    expect(stickyInset()).toBe(0)
    addBar('top', 400, 56)
    expect(stickyInset()).toBe(0)
  })
})
