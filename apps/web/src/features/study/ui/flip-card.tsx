import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

export type SwipeGrade = 'forgot' | 'remembered'

const LEAN_PX = 96
const FLING_PX_PER_S = 640
const FLING_OUT_MS = 220
const TILT_DEG = 8
const FLIP_SPRING = { stiffness: 120, damping: 17 }
const SETTLE = { duration: 0.32, ease: [0.16, 1, 0.3, 1] } as const
const RISE = { opacity: 0, y: 16, scale: 0.97 }
const REST = { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 200, damping: 26 } } as const
const SLAB = 'absolute inset-0 rounded-4xl shadow-object-back md:rounded-5xl'

function leanOf(offset: number): SwipeGrade | null {
  if (offset >= LEAN_PX) return 'remembered'
  if (offset <= -LEAN_PX) return 'forgot'
  return null
}

function flungOf(offset: number, velocity: number): SwipeGrade | null {
  const lean = leanOf(offset)
  if (lean !== null) return lean
  if (velocity >= FLING_PX_PER_S) return 'remembered'
  return velocity <= -FLING_PX_PER_S ? 'forgot' : null
}

function Face({ side, hidden, shade, children }: { side: 'front' | 'back'; hidden: boolean; shade: MotionValue<number> | null; children: ReactNode }) {
  return (
    <div
      aria-hidden={hidden || undefined}
      inert={hidden}
      data-face={side}
      className={cn(
        'relative col-start-1 row-start-1 grid min-w-0 grid-cols-1 motion-safe:backface-hidden motion-reduce:aria-hidden:invisible',
        side === 'front' ? 'motion-safe:translate-z-0.5' : 'motion-safe:-translate-z-0.5 motion-safe:rotate-y-180',
      )}
    >
      {children}
      {shade === null ? null : <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-4xl bg-object-foreground md:rounded-5xl" style={{ opacity: shade }} />}
    </div>
  )
}

function EdgeGlow({ glow }: { glow: MotionValue<number> }) {
  const forgot = useTransform(glow, [-160, -24], [1, 0])
  const remembered = useTransform(glow, [24, 160], [0, 1])
  return (
    <>
      <motion.span aria-hidden="true" className="pointer-events-none fixed inset-y-0 left-0 w-1/3 bg-linear-to-r from-destructive/25 to-transparent" style={{ opacity: forgot }} />
      <motion.span aria-hidden="true" className="pointer-events-none fixed inset-y-0 right-0 w-1/3 bg-linear-to-l from-success/25 to-transparent" style={{ opacity: remembered }} />
    </>
  )
}

export interface FlipCardProps {
  flipped: boolean
  front: ReactNode
  back: ReactNode
  onFlip?: (() => void) | undefined
  onSwipe?: ((grade: SwipeGrade) => void) | undefined
  onLean?: ((grade: SwipeGrade | null) => void) | undefined
}

export function FlipCard({ flipped, front, back, onFlip, onSwipe, onLean }: FlipCardProps) {
  const reduce = useReducedMotion() === true
  const x = useMotionValue(0)
  const glow = useMotionValue(0)
  const rotate = useTransform(x, [-320, 0, 320], [-TILT_DEG, 0, TILT_DEG])
  const angle = useSpring(flipped ? 180 : 0, FLIP_SPRING)
  useEffect(() => {
    const target = flipped ? 180 : 0
    if (reduce) angle.jump(target)
    else angle.set(target)
  }, [angle, flipped, reduce])
  const turn = useTransform(angle, (value) => Math.abs(Math.sin((value * Math.PI) / 180)))
  const lift = useTransform(turn, [0, 1], [0, -22])
  const grow = useTransform(turn, [0, 1], [1, 1.035])
  const shade = useTransform(turn, [0, 1], [0, 0.2])
  const shadowOpacity = useTransform(turn, [0, 1], [0, 0.55])
  const shadowScale = useTransform(turn, [0, 1], [0.92, 0.78])
  const lean = useRef<SwipeGrade | null>(null)
  const pending = useRef<number | null>(null)
  useEffect(() => () => {
    if (pending.current !== null) window.clearTimeout(pending.current)
  }, [])
  const swipeable = onSwipe !== undefined && !reduce

  const setLean = (next: SwipeGrade | null) => {
    if (next === lean.current) return
    lean.current = next
    onLean?.(next)
    if (next !== null && typeof navigator.vibrate === 'function') navigator.vibrate(8)
  }

  const release = (offset: number, velocity: number) => {
    if (pending.current !== null) return
    void animate(glow, 0, SETTLE)
    setLean(null)
    const grade = flungOf(offset, velocity)
    if (grade === null || onSwipe === undefined) {
      void animate(x, 0, { type: 'spring', stiffness: 320, damping: 30 })
      return
    }
    void animate(x, (grade === 'remembered' ? 1 : -1) * window.innerWidth, { duration: FLING_OUT_MS / 1000, ease: [0.4, 0, 1, 1] })
    pending.current = window.setTimeout(() => onSwipe(grade), FLING_OUT_MS)
  }

  return (
    <div data-part="focusmain/flip" className="relative w-full pr-6 pb-9 pl-8 md:max-w-155 md:pt-2 md:pr-8 md:pb-17 md:pl-11">
      <div className="relative grid grid-cols-1 scheme-paper">
        <span aria-hidden="true" className={cn(SLAB, '-translate-x-2.5 translate-y-4 -rotate-5 bg-object-stack-back md:-translate-x-4.5 md:translate-y-7 md:-rotate-6')} />
        <span aria-hidden="true" className={cn(SLAB, 'translate-x-2 translate-y-2.5 rotate-3 bg-object-stack-front md:translate-x-3.5 md:translate-y-4 md:rotate-3')} />
        <motion.div
          className={cn('relative col-start-1 row-start-1 min-w-0 motion-safe:perspective-distant', onFlip !== undefined && 'cursor-pointer', swipeable && 'cursor-grab')}
          style={{ x, rotate }}
          initial={reduce ? false : RISE}
          animate={REST}
          drag={swipeable ? 'x' : false}
          dragMomentum={false}
          onDrag={(_, info) => {
            glow.set(info.offset.x)
            setLean(leanOf(info.offset.x))
          }}
          onDragEnd={(_, info) => release(info.offset.x, info.velocity.x)}
          onTap={(event) => {
            if (onFlip === undefined || (event.target instanceof Element && event.target.closest('button, a') !== null)) return
            onFlip()
          }}
        >
          {reduce ? null : <motion.span aria-hidden="true" className="pointer-events-none absolute inset-x-10 -bottom-5 h-12 rounded-full bg-scrim blur-2xl" style={{ opacity: shadowOpacity, scaleX: shadowScale }} />}
          <motion.div className="relative grid grid-cols-1 motion-safe:transform-3d" style={reduce ? undefined : { rotateY: angle, y: lift, scale: grow }}>
            <Face side="front" hidden={flipped} shade={reduce ? null : shade}>
              {front}
            </Face>
            {back === null ? null : (
              <Face side="back" hidden={!flipped} shade={reduce ? null : shade}>
                {back}
              </Face>
            )}
            {reduce ? null : (
              <>
                <span aria-hidden="true" className="absolute inset-y-6 -left-0.5 w-1 rotate-y-90 bg-object-edge md:inset-y-7" />
                <span aria-hidden="true" className="absolute inset-y-6 -right-0.5 w-1 rotate-y-90 bg-object-edge md:inset-y-7" />
              </>
            )}
          </motion.div>
        </motion.div>
      </div>
      {swipeable ? <EdgeGlow glow={glow} /> : null}
    </div>
  )
}
