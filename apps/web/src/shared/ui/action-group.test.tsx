import { afterEach, describe, expect, it, vi } from 'vitest'

import { Button } from '@/components/ui/button'
import { renderWithIntl } from '../../../tests/render'
import { ActionGroup } from './action-group'

function fakeLayout() {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const width = Number(this.dataset.width ?? 0)
    return { width, height: 44, x: 0, y: 0, top: 0, left: 0, right: width, bottom: 44, toJSON: () => ({}) } as DOMRect
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return Number(this.dataset.room ?? 0)
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function shrinksWhenStacked() {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.dataset.stacked === undefined) return Number(this.dataset.room ?? 0)
    return Math.max(...[...this.children].map((child) => Number((child as HTMLElement).dataset.width ?? 0)))
  })
}

function manualResize() {
  const observers: { callback: () => void; targets: Set<Element> }[] = []
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0)
    return 0
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly entry: { callback: () => void; targets: Set<Element> }
      constructor(callback: () => void) {
        this.entry = { callback, targets: new Set() }
        observers.push(this.entry)
      }
      observe(target: Element) {
        this.entry.targets.add(target)
      }
      disconnect() {
        this.entry.targets.clear()
      }
    },
  )
  return (target: Element) => {
    for (const observer of observers) if (observer.targets.has(target)) observer.callback()
  }
}

const group = (room: number, widths: number[]) =>
  renderWithIntl(
    <ActionGroup data-room={room} data-testid="group">
      {widths.map((width, index) => (
        <Button key={index} data-width={width}>
          {`Nút ${index + 1}`}
        </Button>
      ))}
    </ActionGroup>,
  )

describe('ActionGroup', () => {
  it('keeps the buttons on one row when they fit, never wrapping', () => {
    fakeLayout()
    const { getByTestId } = group(360, [142, 126])
    const element = getByTestId('group')
    expect(element).not.toHaveAttribute('data-stacked')
    expect(element).toHaveAttribute('data-slot', 'action-group')
    expect(element.className).not.toMatch(/flex-wrap/)
    expect(element).toHaveClass('flex-row', 'data-stacked:flex-col', 'data-stacked:*:w-full')
  })

  it('stacks every button, each as wide as the group, when they do not all fit (no lone button on a second row)', () => {
    fakeLayout()
    const { getByTestId } = group(377, [130, 142, 126])
    expect(getByTestId('group')).toHaveAttribute('data-stacked', '')
  })

  it('leaves out a button that is not displayed (max-md:hidden on a phone): no room and no gap for it', () => {
    fakeLayout()
    const { getByTestId } = renderWithIntl(
      <ActionGroup data-room={200} data-testid="group">
        <Button data-width={190}>Đọc tiếp</Button>
        <Button data-width={150} style={{ display: 'none' }}>
          Trang truyện
        </Button>
      </ActionGroup>,
    )
    expect(getByTestId('group')).not.toHaveAttribute('data-stacked')
  })

  it('decides before the first paint (in the layout effect), so the row never shows first', () => {
    fakeLayout()
    const { getByTestId } = group(200, [130, 142])
    expect(getByTestId('group')).toHaveAttribute('data-stacked', '')
  })

  it('goes back to one row when the room grows again, measured as a row: a stacked group in a md:w-auto slot is only as wide as its widest button', () => {
    fakeLayout()
    shrinksWhenStacked()
    const resize = manualResize()
    const { getByTestId } = group(200, [130, 142])
    const element = getByTestId('group')
    expect(element).toHaveAttribute('data-stacked', '')
    element.dataset.room = '442'
    resize(element)
    expect(element).not.toHaveAttribute('data-stacked')
  })

  it('measures again when only the parent grows: a stacked group in a md:w-auto slot keeps its own size, so watching the group alone misses the room', () => {
    fakeLayout()
    shrinksWhenStacked()
    const resize = manualResize()
    const { getByTestId } = group(200, [130, 142])
    const element = getByTestId('group')
    element.dataset.room = '442'
    resize(element.parentElement as Element)
    expect(element).not.toHaveAttribute('data-stacked')
  })

  it('stays stacked, without a net change, when the room grows but the row still does not fit', () => {
    fakeLayout()
    shrinksWhenStacked()
    const resize = manualResize()
    const { getByTestId } = group(200, [130, 142])
    const element = getByTestId('group')
    element.dataset.room = '250'
    resize(element)
    expect(element).toHaveAttribute('data-stacked', '')
  })
})
