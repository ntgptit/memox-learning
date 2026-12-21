export interface WheelInput {
  deltaX: number
  deltaY: number
  deltaMode: number
  now: number
}

export interface WheelPagerOptions {
  threshold?: number
  idleMs?: number
  cooldownMs?: number
  pageHeight?: number
}

export const WHEEL_THRESHOLD = 80
export const WHEEL_IDLE_MS = 180
export const WHEEL_COOLDOWN_MS = 600

export function createWheelPager({ threshold = WHEEL_THRESHOLD, idleMs = WHEEL_IDLE_MS, cooldownMs = WHEEL_COOLDOWN_MS, pageHeight = 800 }: WheelPagerOptions = {}) {
  let distance = 0
  let lastAt = Number.NEGATIVE_INFINITY
  let coolUntil = Number.NEGATIVE_INFINITY
  return {
    feed({ deltaX, deltaY, deltaMode, now }: WheelInput): -1 | 0 | 1 {
      if (deltaY === 0 || Math.abs(deltaX) > Math.abs(deltaY)) return 0
      if (now < coolUntil) {
        coolUntil = Math.max(coolUntil, now + cooldownMs)
        return 0
      }
      const scale = deltaMode === 1 ? 16 : deltaMode === 2 ? pageHeight : 1
      const delta = deltaY * scale
      const continues = now - lastAt <= idleMs && Math.sign(distance) === Math.sign(delta)
      distance = (continues ? distance : 0) + delta
      lastAt = now
      if (Math.abs(distance) < threshold) return 0
      const step = distance > 0 ? 1 : -1
      distance = 0
      coolUntil = now + cooldownMs
      return step
    },
  }
}
