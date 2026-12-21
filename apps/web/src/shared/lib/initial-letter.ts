export function initialLetter(name: string): string {
  const letter = /\p{L}/u.exec(name)
  if (letter !== null) return letter[0].toLocaleUpperCase()
  const first = [...name.trim()][0]
  return first ?? '?'
}
