const NEW_NAME = /^(?:fc|sp)_[a-z]+_[a-z]+_[a-z0-9]+(?:_[a-z0-9]+)*$/

export function findRoutineNames(text: string): string[] {
  const names = new Set<string>()
  for (const [, , literal] of text.matchAll(/(['"`])((?:fc|sp)_[a-z0-9_]+)\1/g)) if (literal !== undefined && NEW_NAME.test(literal)) names.add(literal)
  for (const [, name] of text.matchAll(/rpc\\?\/((?:fc|sp)_[a-z0-9_]+)/g)) if (name !== undefined && NEW_NAME.test(name)) names.add(name)
  return [...names]
}

export function findUnknownRoutineNames(text: string, known: ReadonlySet<string>): string[] {
  return findRoutineNames(text).filter((name) => !known.has(name))
}

export function findOldRoutineNames(text: string, oldNames: ReadonlySet<string>): string[] {
  const found = new Set<string>()
  for (const [, , literal] of text.matchAll(/(['"`])([a-z][a-z0-9_]*)\1/g)) if (literal !== undefined && oldNames.has(literal)) found.add(literal)
  for (const [, name] of text.matchAll(/rpc\\?\/([a-z][a-z0-9_]*)/g)) if (name !== undefined && oldNames.has(name)) found.add(name)
  return [...found]
}
