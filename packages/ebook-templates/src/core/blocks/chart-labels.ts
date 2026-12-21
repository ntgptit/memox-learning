import { estimateTextWidth } from './chart-geometry.ts'

export interface LabelBox {
  left: number
  top: number
  right: number
  bottom: number
}

export type LabelAnchor = 'start' | 'middle' | 'end'

export interface LabelSpot {
  x: number
  y: number
  anchor: LabelAnchor
  upright: boolean
}

export interface ValueLabelRequest {
  key: string
  text: string
  spots: readonly LabelSpot[]
}

export interface PlacedValueLabel extends LabelSpot {
  key: string
  text: string
}

export interface LabelPlacement {
  placed: PlacedValueLabel[]
  hidden: string[]
}

export const LABEL_HALO = 1.5
export const FIGURE_ASCENT = 0.75
export const FIGURE_DESCENT = 0.2

export function valueLabelBox(text: string, spot: LabelSpot, fontSize: number): LabelBox {
  const length = estimateTextWidth(text, fontSize)
  const above = fontSize * FIGURE_ASCENT + LABEL_HALO
  const below = fontSize * FIGURE_DESCENT + LABEL_HALO
  const from = spot.anchor === 'start' ? 0 : spot.anchor === 'middle' ? -length / 2 : -length
  if (spot.upright) {
    return { left: spot.x - above, right: spot.x + below, top: spot.y - from - length - LABEL_HALO, bottom: spot.y - from + LABEL_HALO }
  }
  return { left: spot.x + from - LABEL_HALO, right: spot.x + from + length + LABEL_HALO, top: spot.y - above, bottom: spot.y + below }
}

export function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}

function inside(box: LabelBox, bounds: LabelBox): boolean {
  return box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom
}

export function placeValueLabels(
  requests: readonly ValueLabelRequest[],
  obstacles: readonly LabelBox[],
  bounds: LabelBox,
  fontSize: number,
): LabelPlacement {
  const taken: LabelBox[] = [...obstacles]
  const placed: PlacedValueLabel[] = []
  const hidden: string[] = []
  for (const request of requests) {
    const spot = request.spots.find((candidate) => {
      const box = valueLabelBox(request.text, candidate, fontSize)
      return inside(box, bounds) && !taken.some((other) => boxesOverlap(box, other))
    })
    if (spot === undefined) {
      hidden.push(request.key)
      continue
    }
    taken.push(valueLabelBox(request.text, spot, fontSize))
    placed.push({ ...spot, key: request.key, text: request.text })
  }
  return { placed, hidden }
}
