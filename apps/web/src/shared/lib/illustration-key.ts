export const ILLUSTRATION_COUNT = 30

export const ILLUSTRATION_KEYS: readonly number[] = Array.from({ length: ILLUSTRATION_COUNT }, (_, index) => index + 1)

export function isIllustrationKey(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= ILLUSTRATION_COUNT
}

export function stableHash(id: string): number {
  let hash = 0x81_1c_9d_c5
  for (const char of id.toLowerCase()) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01_00_01_93) >>> 0
  return hash
}

export function illustrationKeyOf(seed: string): number {
  return (stableHash(seed) % ILLUSTRATION_COUNT) + 1
}

export function resolveIllustrationKey(key: number | null | undefined, seed: string): number {
  return isIllustrationKey(key) ? key : illustrationKeyOf(seed)
}
