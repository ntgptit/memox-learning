import { motion, useReducedMotion } from 'motion/react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { SectionSurface } from '@/shared/ui'

import { SKILL_RADAR_RINGS, type ExamSkillGraph, type SkillAxisId } from '../domain/skill-graph'

const AXIS_LABEL: Record<SkillAxisId, 'exam.radar.axis.listening' | 'exam.radar.axis.reading' | 'exam.radar.axis.accuracy' | 'exam.radar.axis.pacing' | 'exam.radar.axis.mastery'> = {
  listening: 'exam.radar.axis.listening',
  reading: 'exam.radar.axis.reading',
  accuracy: 'exam.radar.axis.accuracy',
  pacing: 'exam.radar.axis.pacing',
  mastery: 'exam.radar.axis.mastery',
}

const CENTER = 140
const MAX_RADIUS = 88
const LABEL_RADIUS = 114

function pointAt(index: number, total: number, radius: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total
  return {
    x: Math.round((CENTER + Math.cos(angle) * radius) * 10) / 10,
    y: Math.round((CENTER + Math.sin(angle) * radius) * 10) / 10,
  }
}

function polygonPoints(values: readonly number[]): string {
  return values
    .map((ratio, index) => {
      const point = pointAt(index, values.length, MAX_RADIUS * ratio)
      return `${point.x},${point.y}`
    })
    .join(' ')
}

export interface ExamSkillRadarProps {
  graph: ExamSkillGraph
  title?: string
  className?: string
}

export function ExamSkillRadar({ graph, title, className }: ExamSkillRadarProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const count = graph.axes.length
  const ratios = graph.axes.map((axis) => (axis.hasData ? Math.max(0.08, axis.value / 100) : 0.08))
  const collapsedPoints = polygonPoints(graph.axes.map(() => 0.08))
  const expandedPoints = polygonPoints(ratios)
  const heading = title ?? t('exam.radar.title')

  return (
    <SectionSurface
      as="section"
      aria-label={heading}
      className={cn('flex min-w-0 flex-col gap-5 p-5 md:p-6', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="type-heading text-foreground">{heading}</h2>
        <Badge variant="accent" className="tabular-nums">
          {t('exam.radar.overall')}: {t('exam.overview.percent', { value: graph.overall })}
        </Badge>
      </div>

      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="mx-auto flex w-full max-w-72 items-center justify-center">
          <svg viewBox="0 0 280 280" role="img" aria-label={heading} className="h-auto w-full">
            {SKILL_RADAR_RINGS.map((ring) => (
              <polygon
                key={ring}
                points={polygonPoints(graph.axes.map(() => ring))}
                fill="none"
                stroke="var(--border)"
                strokeWidth={1}
              />
            ))}
            {graph.axes.map((axis, index) => {
              const tip = pointAt(index, count, MAX_RADIUS)
              return <line key={axis.id} x1={CENTER} y1={CENTER} x2={tip.x} y2={tip.y} stroke="var(--border)" strokeWidth={1} />
            })}
            <motion.polygon
              initial={reduced ? { points: expandedPoints, opacity: 1 } : { points: collapsedPoints, opacity: 0.4 }}
              animate={{ points: expandedPoints, opacity: 1 }}
              transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
              fill="var(--primary)"
              fillOpacity={0.2}
              stroke="var(--primary)"
              strokeWidth={2}
              strokeLinejoin="round"
            />
            {graph.axes.map((axis, index) => {
              const dot = pointAt(index, count, MAX_RADIUS * (ratios[index] ?? 0.08))
              return <circle key={axis.id} cx={dot.x} cy={dot.y} r={4} fill="var(--primary)" />
            })}
            {graph.axes.map((axis, index) => {
              const labelPos = pointAt(index, count, LABEL_RADIUS)
              const anchor = labelPos.x < CENTER - 12 ? 'end' : labelPos.x > CENTER + 12 ? 'start' : 'middle'
              return (
                <text
                  key={axis.id}
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor={anchor}
                  dominantBaseline="central"
                  fill="var(--muted-foreground)"
                  fontSize={12}
                >
                  {t(AXIS_LABEL[axis.id])}
                </text>
              )
            })}
          </svg>
        </div>

        <div className="flex flex-col gap-4">
          <ul className="flex flex-col gap-2">
            {graph.axes.map((axis) => (
              <li key={axis.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-tint px-4 py-2.5">
                <span className="type-label text-foreground">{t(AXIS_LABEL[axis.id])}</span>
                <span className="type-item text-link tabular-nums">
                  {axis.hasData ? t('exam.overview.percent', { value: axis.value }) : t('exam.radar.noData')}
                </span>
              </li>
            ))}
          </ul>

          {graph.strongest !== null || graph.weakest !== null ? (
            <div className="flex flex-wrap gap-2">
              {graph.strongest === null ? null : (
                <Badge variant="success">{t('exam.radar.strongest', { axis: t(AXIS_LABEL[graph.strongest]) })}</Badge>
              )}
              {graph.weakest === null ? null : (
                <Badge variant="exam">{t('exam.radar.weakest', { axis: t(AXIS_LABEL[graph.weakest]) })}</Badge>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </SectionSurface>
  )
}
