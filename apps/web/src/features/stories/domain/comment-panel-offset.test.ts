import { describe, expect, it } from 'vitest'

import { commentPanelOffset } from './comment-panel-offset'

const base = { anchorTop: 1200, panelHeight: 500, columnHeight: 4000, viewTop: 1000, viewBottom: 1900 }

describe('commentPanelOffset', () => {
  it('puts the panel level with the chosen paragraph when it fits on screen', () => {
    expect(commentPanelOffset(base)).toBe(1200)
  })

  it('lifts the panel so its bottom stays on screen when the paragraph is low', () => {
    expect(commentPanelOffset({ ...base, anchorTop: 1700 })).toBe(1400)
  })

  it('keeps the panel under the top bar when the paragraph starts above the screen', () => {
    expect(commentPanelOffset({ ...base, anchorTop: 600 })).toBe(1000)
  })

  it('keeps the top on screen when the panel is taller than the screen', () => {
    expect(commentPanelOffset({ ...base, anchorTop: 1500, panelHeight: 1200 })).toBe(1000)
  })

  it('never leaves the column at its end', () => {
    expect(commentPanelOffset({ ...base, anchorTop: 3800, viewTop: 3300, viewBottom: 4200 })).toBe(3500)
  })

  it('never goes above the column', () => {
    expect(commentPanelOffset({ ...base, anchorTop: 10, viewTop: -66, viewBottom: 834 })).toBe(10)
    expect(commentPanelOffset({ ...base, anchorTop: -40, viewTop: -66, viewBottom: 834 })).toBe(0)
  })
})
