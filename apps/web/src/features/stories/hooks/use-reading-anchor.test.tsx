import { act, render, renderHook } from '@testing-library/react'
import { StrictMode, useEffect, useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { READ_DWELL_MS, type AnchorBlock } from '../domain/reading-anchor'
import { START_POSITION, type ReadingPosition } from '../domain/reading-position'

import { blockAnchorId } from './reading-anchor-dom'
import { SAVE_DELAY_MS, SCROLLING_MS, useReadingAnchor, type ReadingAnchor } from './use-reading-anchor'

const BLOCKS: AnchorBlock[] = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].map((id, index) => ({ id, position: index + 1, length: 100 }))

const page = { y: 0, blockHeight: 300 }

function drawBlocks() {
  BLOCKS.forEach((block, index) => {
    const element = document.createElement('div')
    element.id = blockAnchorId(block.id)
    element.getBoundingClientRect = () => ({ top: index * page.blockHeight - page.y, bottom: index * page.blockHeight + 280 - page.y, left: 0, height: 280 }) as DOMRect
    document.body.append(element)
  })
}

function userScrollsTo(y: number) {
  act(() => {
    window.dispatchEvent(new Event('wheel'))
    page.y = y
    document.dispatchEvent(new Event('scroll'))
  })
}

describe('useReadingAnchor', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    page.y = 0
    page.blockHeight = 300
    window.scrollTo = vi.fn((options?: ScrollToOptions | number) => {
      if (typeof options === 'object') page.y = options.top ?? page.y
    }) as typeof window.scrollTo
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => page.y })
    drawBlocks()
  })

  afterEach(() => {
    vi.useRealTimers()
    document.body.replaceChildren()
  })

  function track(position: ReadingPosition, blocks: AnchorBlock[] | null = BLOCKS) {
    const save = vi.fn().mockResolvedValue(undefined)
    const view = renderHook((props: { blocks: AnchorBlock[] | null }) => useReadingAnchor({ chapterId: 'c1', blocks: props.blocks, position, save }), {
      initialProps: { blocks },
    })
    return { save, view }
  }

  it('does not move the saved place just because the chapter was opened (STY-18)', () => {
    const { save, view } = track(START_POSITION)
    act(() => {
      vi.advanceTimersByTime(READ_DWELL_MS - 1)
    })
    view.unmount()
    expect(save).not.toHaveBeenCalled()
  })

  it('counts the chapter as being read after the learner stays 5 s', () => {
    const { save } = track(START_POSITION)
    act(() => {
      vi.advanceTimersByTime(READ_DWELL_MS)
    })
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ chapterId: 'c1', paragraphId: 'b1', paragraphPosition: 1, charOffset: 0 }))
  })

  it('saves the paragraph at the top line 2 s after the learner stops scrolling, once', () => {
    const { save } = track(START_POSITION)
    userScrollsTo(610)
    act(() => {
      vi.advanceTimersByTime(SAVE_DELAY_MS - 1)
    })
    expect(save).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ paragraphId: 'b3' }))
    act(() => {
      vi.advanceTimersByTime(READ_DWELL_MS)
    })
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('writes the place at once when the page is hidden or left', () => {
    const { save } = track(START_POSITION)
    userScrollsTo(910)
    act(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ paragraphId: 'b4' }))
    userScrollsTo(610)
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ paragraphId: 'b3' }))
  })

  it('marks the chapter read when its end is on screen, and writes a pending place on leaving', () => {
    const { save, view } = track(START_POSITION)
    userScrollsTo(1100)
    view.unmount()
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ paragraphId: 'b6', ratio: 1, readChapterIds: ['c1'] }))
  })

  it('marks the chapter read the moment its end is reached, without waiting for the scroll to settle (AC-ST26)', () => {
    const { save } = track(START_POSITION)
    userScrollsTo(1100)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ readChapterIds: ['c1'] }))
  })

  it('keeps the chapter read when the learner scrolls back up at once (AC-ST26)', () => {
    const { save, view } = track(START_POSITION)
    userScrollsTo(1100)
    userScrollsTo(310)
    act(() => {
      vi.advanceTimersByTime(SAVE_DELAY_MS)
    })
    view.unmount()
    expect(save).toHaveBeenCalledTimes(2)
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ paragraphId: 'b2', readChapterIds: ['c1'] }))
  })

  it('does not write at the end again for a chapter already read', () => {
    const { save } = track({ ...START_POSITION, readChapterIds: ['c1'] })
    userScrollsTo(1100)
    expect(save).not.toHaveBeenCalled()
  })

  it('opens at the saved paragraph and says so', async () => {
    const { view } = track({ ...START_POSITION, chapterId: 'c1', paragraphId: 'b3', paragraphPosition: 3, ratio: 0.4 })
    await act(async () => {
      await Promise.resolve()
    })
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 600 - 8, behavior: 'instant' })
    expect(view.result.current.resumed).toBe(true)
  })

  function observeResize(): () => void {
    let resize: () => void = () => undefined
    globalThis.ResizeObserver = class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver
    return () => act(() => resize())
  }

  it('keeps the resumed line while the page above it grows, also after a tap on a control (AC-ST17, AC-ST18)', async () => {
    const resize = observeResize()
    track({ ...START_POSITION, chapterId: 'c1', paragraphId: 'b3', paragraphPosition: 3 })
    await act(async () => {
      await Promise.resolve()
    })
    page.blockHeight = 400
    resize()
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 800 - 8, behavior: 'instant' })
    act(() => {
      window.dispatchEvent(new Event('pointerdown'))
    })
    page.blockHeight = 450
    resize()
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 900 - 8, behavior: 'instant' })
  })

  it('does not take a scroll the learner did not make (layout, clamping) as the new line', async () => {
    const resize = observeResize()
    track({ ...START_POSITION, chapterId: 'c1', paragraphId: 'b3', paragraphPosition: 3 })
    await act(async () => {
      await Promise.resolve()
    })
    act(() => {
      window.dispatchEvent(new Event('pointerdown'))
      page.y = 300
      document.dispatchEvent(new Event('scroll'))
    })
    page.blockHeight = 400
    resize()
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 800 - 8, behavior: 'instant' })
  })

  it('follows the line the learner scrolled to, and leaves a scroll in progress alone', () => {
    const resize = observeResize()
    track(START_POSITION)
    page.blockHeight = 400
    userScrollsTo(1300)
    page.blockHeight = 500
    resize()
    expect(window.scrollTo).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(SCROLLING_MS)
    })
    resize()
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 1500 - 8, behavior: 'instant' })
  })

  it('turns off the browser scroll anchoring while the reader is open, so only the reading line moves the page', () => {
    const { view } = track(START_POSITION)
    expect(document.documentElement.style.overflowAnchor).toBe('none')
    view.unmount()
    expect(document.documentElement.style.overflowAnchor).toBe('')
  })

  it('starts the chapter over on request', async () => {
    const { view, save } = track({ ...START_POSITION, chapterId: 'c1', paragraphId: 'b3', paragraphPosition: 3 })
    await act(async () => {
      await Promise.resolve()
    })
    act(() => view.result.current.startOver())
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'instant' })
    expect(view.result.current.resumed).toBe(false)
    act(() => {
      vi.advanceTimersByTime(READ_DWELL_MS - 1)
    })
    view.unmount()
    expect(save).not.toHaveBeenCalled()
  })

  it('moves the saved place to the chapter start once the learner reads there', async () => {
    const { view, save } = track({ ...START_POSITION, chapterId: 'c1', paragraphId: 'b3', paragraphPosition: 3 })
    await act(async () => {
      await Promise.resolve()
    })
    act(() => view.result.current.startOver())
    act(() => {
      vi.advanceTimersByTime(READ_DWELL_MS)
    })
    view.unmount()
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ paragraphId: 'b1', charOffset: 0 }))
  })

  it('jumps to a requested paragraph below the sticky bar and keeps that anchor across layout changes', async () => {
    const resize = observeResize()
    const bar = document.createElement('div')
    bar.setAttribute('data-slot', 'sticky-bar')
    bar.setAttribute('data-side', 'top')
    bar.getBoundingClientRect = () => ({ top: 0, bottom: 56, height: 56 }) as DOMRect
    document.body.append(bar)
    const { view } = track({ ...START_POSITION, chapterId: 'c1', paragraphId: 'b2', paragraphPosition: 2 })
    await act(async () => {
      await Promise.resolve()
    })
    act(() => view.result.current.jumpTo('b5'))
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 1200 - 56 - 8, behavior: 'instant' })
    expect(view.result.current.resumed).toBe(false)
    page.blockHeight = 400
    resize()
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 1600 - 56 - 8, behavior: 'instant' })
  })

  it('ignores jumpTo for an unknown block or before blocks are drawn', () => {
    const { view } = track(START_POSITION, null)
    act(() => view.result.current.jumpTo('b2'))
    expect(window.scrollTo).not.toHaveBeenCalled()
    view.rerender({ blocks: BLOCKS })
    act(() => view.result.current.jumpTo('missing'))
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('does nothing until the blocks are drawn', () => {
    const { save } = track(START_POSITION, null)
    act(() => {
      vi.advanceTimersByTime(READ_DWELL_MS)
    })
    expect(save).not.toHaveBeenCalled()
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  function ReaderHarness({ position, save, onAnchor }: { position: ReadingPosition; save: (position: ReadingPosition) => Promise<void>; onAnchor?: (anchor: ReadingAnchor) => void }) {
    const anchor = useReadingAnchor({ chapterId: 'c1', blocks: BLOCKS, position, save })
    const refs = useRef<(HTMLDivElement | null)[]>([])
    useEffect(() => {
      onAnchor?.(anchor)
    }, [anchor, onAnchor])
    useEffect(() => {
      refs.current.forEach((element, index) => {
        if (element !== null) {
          element.getBoundingClientRect = () => ({ top: index * page.blockHeight - page.y, bottom: index * page.blockHeight + 280 - page.y, left: 0, height: 280 }) as DOMRect
        }
      })
    }, [])
    return (
      <div>
        {BLOCKS.map((block, index) => (
          <div
            key={block.id}
            id={blockAnchorId(block.id)}
            ref={(element) => {
              refs.current[index] = element
            }}
          />
        ))}
      </div>
    )
  }

  it('keeps the scrolled place instead of resetting to chapter start when React unmounts the reader DOM', () => {
    document.body.replaceChildren()
    const save = vi.fn().mockResolvedValue(undefined)
    const view = render(<ReaderHarness position={START_POSITION} save={save} />)
    userScrollsTo(610)
    view.unmount()
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ paragraphId: 'b3' }))
  })

  it('does not overwrite an already saved place with chapter start on unmount', () => {
    document.body.replaceChildren()
    const save = vi.fn().mockResolvedValue(undefined)
    const view = render(<ReaderHarness position={START_POSITION} save={save} />)
    userScrollsTo(610)
    act(() => {
      vi.advanceTimersByTime(SAVE_DELAY_MS)
    })
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ paragraphId: 'b3' }))
    view.unmount()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('keeps chapter completion on immediate unmount when React removes the reader DOM', () => {
    document.body.replaceChildren()
    const save = vi.fn().mockResolvedValue(undefined)
    const view = render(<ReaderHarness position={START_POSITION} save={save} />)
    userScrollsTo(1100)
    view.unmount()
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ paragraphId: 'b6', ratio: 1, readChapterIds: ['c1'] }))
  })

  it('does not reset a resumed place to chapter start after dwelling and unmounting', async () => {
    document.body.replaceChildren()
    const save = vi.fn().mockResolvedValue(undefined)
    const resumedPosition: ReadingPosition = { ...START_POSITION, chapterId: 'c1', paragraphId: 'b3', paragraphPosition: 3, ratio: 0.4 }
    const view = render(<ReaderHarness position={resumedPosition} save={save} />)
    await act(async () => {
      await Promise.resolve()
    })
    act(() => {
      vi.advanceTimersByTime(READ_DWELL_MS)
    })
    view.unmount()
    expect(save).not.toHaveBeenCalled()
  })

  it('still restores the saved paragraph under React StrictMode', async () => {
    document.body.replaceChildren()
    const save = vi.fn().mockResolvedValue(undefined)
    let latestAnchor: ReadingAnchor | null = null
    const resumedPosition: ReadingPosition = { ...START_POSITION, chapterId: 'c1', paragraphId: 'b3', paragraphPosition: 3, ratio: 0.4 }
    render(
      <StrictMode>
        <ReaderHarness position={resumedPosition} save={save} onAnchor={(anchor) => (latestAnchor = anchor)} />
      </StrictMode>,
    )
    await act(async () => {
      await Promise.resolve()
    })
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 600 - 8, behavior: 'instant' })
    expect(latestAnchor).not.toBeNull()
    expect((latestAnchor as unknown as ReadingAnchor).resumed).toBe(true)
  })
})
