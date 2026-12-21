export interface FitTextInput {
  max: number
  min: number
  fits: (size: number) => boolean
}

export interface FitTextResult {
  size: number
  wraps: boolean
}

export interface FitBounds {
  max: number
  min: number
}

export function fitTextSize({ max, min, fits }: FitTextInput): FitTextResult {
  const top = Math.floor(max)
  const bottom = Math.min(Math.ceil(min), top)
  if (fits(top)) return { size: top, wraps: false }
  if (!fits(bottom)) return { size: bottom, wraps: true }
  let low = bottom
  let high = top
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2)
    if (fits(middle)) low = middle
    else high = middle
  }
  return { size: low, wraps: false }
}

export function scaledFitBounds(bounds: FitBounds, offsetPx: number, floor = 16): FitBounds {
  return { max: Math.max(floor, bounds.max + offsetPx), min: Math.max(floor, bounds.min + offsetPx) }
}
