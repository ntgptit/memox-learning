export interface DeckNodeRef {
  id: string
  parentId: string | null
}

function findCycles(parentOf: ReadonlyMap<string, string>): string[][] {
  const cycles: string[][] = []
  const done = new Set<string>()
  for (const start of parentOf.keys()) {
    const path: string[] = []
    const onPath = new Set<string>()
    let current: string | undefined = start
    while (current !== undefined && !done.has(current) && !onPath.has(current)) {
      onPath.add(current)
      path.push(current)
      current = parentOf.get(current)
    }
    if (current !== undefined && onPath.has(current)) cycles.push(path.slice(path.indexOf(current)))
    for (const id of path) done.add(id)
  }
  return cycles
}

function cycleRoot(cycle: readonly string[]): string {
  return cycle.reduce((smallest, id) => (id < smallest ? id : smallest))
}

export function parentCycleRoots(decks: readonly DeckNodeRef[]): Map<string, string> {
  const roots = new Map<string, string>()
  for (const cycle of findCycles(existingParents(decks))) {
    const root = cycleRoot(cycle)
    for (const id of cycle) roots.set(id, root)
  }
  return roots
}

function existingParents(decks: readonly DeckNodeRef[]): Map<string, string> {
  const ids = new Set(decks.map((deck) => deck.id))
  const parentOf = new Map<string, string>()
  for (const deck of decks) {
    if (deck.parentId !== null && ids.has(deck.parentId)) parentOf.set(deck.id, deck.parentId)
  }
  return parentOf
}

function groupBy<T extends DeckNodeRef>(decks: readonly T[], parentFor: (deck: T) => string | null): Map<string | null, T[]> {
  const map = new Map<string | null, T[]>()
  for (const deck of decks) {
    const parent = parentFor(deck)
    const siblings = map.get(parent) ?? []
    siblings.push(deck)
    map.set(parent, siblings)
  }
  return map
}

export function childrenByParent<T extends DeckNodeRef>(decks: readonly T[]): Map<string | null, T[]> {
  const parentOf = existingParents(decks)
  const roots = new Set(parentCycleRoots(decks).values())
  return groupBy(decks, (deck) => (roots.has(deck.id) ? null : (parentOf.get(deck.id) ?? null)))
}

export function subtreeIds(rootId: string, decks: readonly DeckNodeRef[]): string[] {
  const parentOf = existingParents(decks)
  const children = groupBy(decks, (deck) => parentOf.get(deck.id) ?? null)
  const result: string[] = []
  const seen = new Set<string>()
  const stack = [rootId]
  while (stack.length > 0) {
    const id = stack.pop() as string
    if (seen.has(id)) continue
    seen.add(id)
    result.push(id)
    for (const child of children.get(id) ?? []) stack.push(child.id)
  }
  return result
}

export function visibleBranchIds(rootId: string, decks: readonly (DeckNodeRef & { isHidden: boolean })[]): string[] {
  const parentOf = existingParents(decks)
  const children = groupBy(decks, (deck) => parentOf.get(deck.id) ?? null)
  const result: string[] = []
  const seen = new Set<string>()
  const stack = [rootId]
  while (stack.length > 0) {
    const id = stack.pop() as string
    if (seen.has(id)) continue
    seen.add(id)
    result.push(id)
    for (const child of children.get(id) ?? []) if (!child.isHidden) stack.push(child.id)
  }
  return result
}

export function folderDeckIds(decks: readonly DeckNodeRef[], deckIdsWithCards: ReadonlySet<string> = new Set()): Set<string> {
  const folders = new Set<string>()
  for (const deck of decks) {
    if (deck.parentId !== null && !deckIdsWithCards.has(deck.parentId)) folders.add(deck.parentId)
  }
  return folders
}

export function isInParentCycle(deckId: string, decks: readonly DeckNodeRef[]): boolean {
  const parentOf = existingParents(decks)
  const seen = new Set<string>()
  let current = parentOf.get(deckId)
  while (current !== undefined && !seen.has(current)) {
    if (current === deckId) return true
    seen.add(current)
    current = parentOf.get(current)
  }
  return false
}

export function wouldCreateCycle(deckId: string, newParentId: string | null, decks: readonly DeckNodeRef[]): boolean {
  if (newParentId === null) return false
  return subtreeIds(deckId, decks).includes(newParentId)
}

export function selectableParentIds(deckId: string | null, decks: readonly DeckNodeRef[]): string[] {
  const blocked = new Set(deckId === null ? [] : subtreeIds(deckId, decks))
  return decks.map((deck) => deck.id).filter((id) => !blocked.has(id))
}

export function deckCopyTargets<T extends { id: string; parentId: string | null; firstLanguageId: number; secondLanguageId: number }>(
  deck: Pick<T, 'id' | 'firstLanguageId' | 'secondLanguageId'>,
  decks: readonly T[],
  deckIdsWithCards: ReadonlySet<string>,
): T[] {
  const own = new Set(subtreeIds(deck.id, decks.map((other) => ({ id: other.id, parentId: other.parentId }))))
  return decks.filter(
    (other) => !own.has(other.id) && !deckIdsWithCards.has(other.id) && other.firstLanguageId === deck.firstLanguageId && other.secondLanguageId === deck.secondLanguageId,
  )
}
