import { z } from 'zod'

import type { Json } from './local-exam-rows'

export const anyJson = z.custom<Json>(() => true)

export const jsonObject = z.record(z.string(), anyJson)

export const jsonObjects = z.array(jsonObject)

const seconds = z.number().nonnegative()

export const exactAudioPositions = z.record(z.string(), seconds)

export function recordKeeping<T>(value: z.ZodType<T>) {
  return z
    .record(z.string(), z.unknown())
    .catch({})
    .transform((raw) =>
      Object.fromEntries(
        Object.entries(raw).flatMap(([key, item]) => {
          const parsed = value.safeParse(item)
          return parsed.success ? [[key, parsed.data] as const] : []
        }),
      ),
    )
}

export const audioPositions = recordKeeping(seconds)

export function parseStoredJson<T>(schema: z.ZodType<T>, text: string | null | undefined, fallback: T): T {
  if (text === null || text === undefined || text === '') return fallback
  try {
    const parsed = schema.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : fallback
  } catch {
    return fallback
  }
}

export function jsonObjectOf(raw: unknown): Record<string, unknown> | null {
  let value = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
  }
  const parsed = z.record(z.string(), z.unknown()).safeParse(value)
  return parsed.success ? parsed.data : null
}
