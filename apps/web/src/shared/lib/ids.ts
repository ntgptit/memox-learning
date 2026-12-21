export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function newId(): string {
  return crypto.randomUUID()
}

export const STUDYBLOOM_ID_NAMESPACE = '6f1d2c4e-8b3a-4e57-9c1f-2a7b5d9e0c13'

export async function nameBasedId(name: string, namespace: string = STUDYBLOOM_ID_NAMESPACE): Promise<string> {
  const namespaceBytes = Uint8Array.from((namespace.replace(/-/g, '').match(/../g) ?? []).map((pair) => parseInt(pair, 16)))
  const nameBytes = new TextEncoder().encode(name)
  const input = new Uint8Array(namespaceBytes.length + nameBytes.length)
  input.set(namespaceBytes)
  input.set(nameBytes, namespaceBytes.length)
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', input)).slice(0, 16)
  hash[6] = (hash[6]! & 0x0f) | 0x50
  hash[8] = (hash[8]! & 0x3f) | 0x80
  const hex = [...hash].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
