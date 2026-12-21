import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

import { chartColour } from './chart-geometry.ts'

export type PointShape = 'circle' | 'square' | 'triangle' | 'diamond'

const SHAPES: readonly PointShape[] = ['circle', 'square', 'triangle', 'diamond']
const LINE_DASHES: readonly (string | undefined)[] = ['6 4', undefined, '2 3', '8 3 2 3']

export function pointShape(seriesIndex: number, print: boolean): PointShape {
  return print ? (SHAPES[seriesIndex % SHAPES.length] ?? 'circle') : 'circle'
}

export function lineDash(seriesIndex: number, lineCount: number, print: boolean): string | undefined {
  if (!print || lineCount < 2) return undefined
  return LINE_DASHES[seriesIndex % LINE_DASHES.length]
}

export function PointMarker({
  shape,
  x,
  y,
  r,
  fill,
  stroke,
  strokeWidth,
  dataKey,
}: {
  shape: PointShape
  x: number
  y: number
  r: number
  fill: string
  stroke: string
  strokeWidth: number
  dataKey?: string
}): ReactNode {
  const common = { 'data-chart-key': dataKey, 'data-chart-point': shape, fill, stroke, strokeWidth }
  if (shape === 'square') return <rect {...common} x={x - r} y={y - r} width={r * 2} height={r * 2} />
  if (shape === 'triangle') {
    const h = r * 1.25
    return <path {...common} d={`M ${String(x)} ${String(y - h)} L ${String(x + h)} ${String(y + h * 0.75)} L ${String(x - h)} ${String(y + h * 0.75)} Z`} />
  }
  if (shape === 'diamond') {
    const h = r * 1.3
    return <path {...common} d={`M ${String(x)} ${String(y - h)} L ${String(x + h)} ${String(y)} L ${String(x)} ${String(y + h)} L ${String(x - h)} ${String(y)} Z`} />
  }
  return <circle {...common} cx={x} cy={y} r={r} />
}

export function LegendSwatch({
  colourIndex,
  mark,
  lineCount = 1,
  print = false,
}: {
  colourIndex: number
  mark: 'bar' | 'line' | 'slice'
  lineCount?: number
  print?: boolean
}): ReactNode {
  if (print) {
    const colour = mark === 'bar' ? `var(--tr-bar-${String((colourIndex % 4) + 1)}, ${chartColour(colourIndex)})` : chartColour(colourIndex)
    return (
      <svg aria-hidden="true" data-chart-series={colourIndex} data-chart-swatch={mark === 'line' ? 'line' : 'block'} viewBox="0 0 24 12" className="h-3 w-6 shrink-0 overflow-visible">
        {mark === 'line' ? (
          <>
            <line x1={1} x2={23} y1={6} y2={6} stroke={colour} strokeWidth={2} strokeDasharray={lineDash(colourIndex, lineCount, true)} />
            <PointMarker shape={pointShape(colourIndex, true)} x={12} y={6} r={3.5} fill={colour} stroke="var(--eb-chart-edge, var(--eb-ink))" strokeWidth={1} />
          </>
        ) : (
          <rect x={6} y={0.5} width={11} height={11} fill={colour} stroke="var(--eb-chart-edge, var(--eb-ink))" strokeWidth={1} />
        )}
      </svg>
    )
  }
  return mark === 'line' ? (
    <span aria-hidden="true" data-chart-series={colourIndex} data-chart-swatch="line" className="inline-block h-0.5 w-4 shrink-0 rounded-full" style={{ backgroundColor: chartColour(colourIndex) }} />
  ) : (
    <span aria-hidden="true" data-chart-series={colourIndex} data-chart-swatch="block" className="inline-block size-3 shrink-0 rounded-sm" style={{ backgroundColor: chartColour(colourIndex) }} />
  )
}

export function useFitWidth<T extends HTMLElement>(): [RefObject<T | null>, number | undefined] {
  const ref = useRef<T | null>(null)
  const [width, setWidth] = useState<number | undefined>(undefined)
  useEffect(() => {
    const node = ref.current
    if (node === null || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const next = Math.floor(node.clientWidth)
      if (next > 0) setWidth((prev) => (prev === next ? prev : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}
