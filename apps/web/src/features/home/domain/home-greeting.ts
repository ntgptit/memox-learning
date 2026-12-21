export type GreetingKind = 'night' | 'morning' | 'afternoon' | 'evening'

export function greetingKind(hour: number): GreetingKind {
  if (hour < 5) return 'night'
  if (hour < 12) return 'morning'
  if (hour < 18) return 'afternoon'
  return 'evening'
}

export function greetingName(displayName: string | null | undefined, email: string | null | undefined): string | null {
  const name = displayName?.trim()
  if (name !== undefined && name !== '') return name
  const local = email?.split('@')[0]?.trim()
  return local === undefined || local === '' ? null : local
}
