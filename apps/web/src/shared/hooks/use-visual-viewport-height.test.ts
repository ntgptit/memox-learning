// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { useVisualViewportHeight, VISUAL_VIEWPORT_VARIABLE } from './use-visual-viewport-height'

class FakeViewport extends EventTarget {
  height = 640
}

let viewport: FakeViewport

function setViewport(value: FakeViewport | undefined) {
  Object.defineProperty(window, 'visualViewport', { configurable: true, value })
}

describe('useVisualViewportHeight', () => {
  beforeEach(() => {
    viewport = new FakeViewport()
    setViewport(viewport)
    document.documentElement.style.removeProperty(VISUAL_VIEWPORT_VARIABLE)
  })

  afterEach(() => {
    setViewport(undefined)
  })

  it('does nothing while turned off', () => {
    const { result } = renderHook(() => useVisualViewportHeight(false))
    expect(result.current).toBeNull()
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('')
  })

  it('gives the visible height and writes it to --vvh, following the keyboard as it opens', () => {
    const { result } = renderHook(() => useVisualViewportHeight(true))
    expect(result.current).toBe(640)
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('640px')
    act(() => {
      viewport.height = 351.6
      viewport.dispatchEvent(new Event('resize'))
    })
    expect(result.current).toBe(352)
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('352px')
    act(() => {
      viewport.height = 360
      viewport.dispatchEvent(new Event('scroll'))
    })
    expect(result.current).toBe(360)
  })

  it('stops listening and clears --vvh when turned off or unmounted', () => {
    const { result, rerender, unmount } = renderHook(({ on }) => useVisualViewportHeight(on), { initialProps: { on: true } })
    rerender({ on: false })
    expect(result.current).toBeNull()
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('')
    act(() => {
      viewport.height = 300
      viewport.dispatchEvent(new Event('resize'))
    })
    expect(result.current).toBeNull()
    rerender({ on: true })
    expect(result.current).toBe(300)
    unmount()
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('')
  })

  it('keeps --vvh while another consumer is still on, and clears it with the last one', () => {
    const first = renderHook(() => useVisualViewportHeight(true))
    const second = renderHook(({ on }) => useVisualViewportHeight(on), { initialProps: { on: true } })
    first.unmount()
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('640px')
    act(() => {
      viewport.height = 420
      viewport.dispatchEvent(new Event('resize'))
    })
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('420px')
    second.rerender({ on: false })
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('')
    second.unmount()
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('')
  })

  it('counts consumers per element, so one target leaving does not clear another', () => {
    const element = document.createElement('div')
    const onElement = renderHook(() => useVisualViewportHeight(true, { target: element }))
    const onRoot = renderHook(() => useVisualViewportHeight(true))
    onElement.unmount()
    expect(element.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('')
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('640px')
    onRoot.unmount()
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('')
  })

  it('writes the variable on the element it is given', () => {
    const element = document.createElement('div')
    renderHook(() => useVisualViewportHeight(true, { target: element }))
    expect(element.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('640px')
    expect(document.documentElement.style.getPropertyValue(VISUAL_VIEWPORT_VARIABLE)).toBe('')
  })

  it('is null on a browser without visualViewport', () => {
    setViewport(undefined)
    const { result } = renderHook(() => useVisualViewportHeight(true))
    expect(result.current).toBeNull()
  })
})
