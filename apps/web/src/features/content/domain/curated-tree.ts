export interface TreeNodeData {
  id: string
  parentId: string | null
  firstName: string
  secondName: string
  cardCount: number
}

export interface TreeNode {
  deck: TreeNodeData
  children: TreeNode[]
  cardTotal: number
  subDeckTotal: number
}

function childrenOf(nodes: readonly TreeNodeData[]): Map<string | null, TreeNodeData[]> {
  const byParent = new Map<string | null, TreeNodeData[]>()
  for (const node of nodes) {
    const siblings = byParent.get(node.parentId)
    if (siblings === undefined) byParent.set(node.parentId, [node])
    else siblings.push(node)
  }
  return byParent
}

export function buildTree(nodes: readonly TreeNodeData[], rootId: string): TreeNode | null {
  const byParent = childrenOf(nodes)
  const seen = new Set<string>()
  const build = (deck: TreeNodeData): TreeNode => {
    seen.add(deck.id)
    const children = (byParent.get(deck.id) ?? []).filter((child) => !seen.has(child.id)).map(build)
    return {
      deck,
      children,
      cardTotal: deck.cardCount + children.reduce((sum, child) => sum + child.cardTotal, 0),
      subDeckTotal: children.reduce((sum, child) => sum + 1 + child.subDeckTotal, 0),
    }
  }
  const root = nodes.find((node) => node.id === rootId)
  return root === undefined ? null : build(root)
}

export function findNode(tree: TreeNode, id: string): TreeNode | null {
  if (tree.deck.id === id) return tree
  for (const child of tree.children) {
    const found = findNode(child, id)
    if (found !== null) return found
  }
  return null
}

export function pathTo(nodes: readonly TreeNodeData[], id: string): TreeNodeData[] {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const path: TreeNodeData[] = []
  let current = byId.get(id)
  while (current !== undefined && !path.includes(current)) {
    path.unshift(current)
    current = current.parentId === null ? undefined : byId.get(current.parentId)
  }
  return path
}

export function subtreeIds(nodes: readonly TreeNodeData[], id: string): Set<string> {
  const byParent = childrenOf(nodes)
  const ids = new Set<string>()
  const visit = (deckId: string) => {
    if (ids.has(deckId)) return
    ids.add(deckId)
    for (const child of byParent.get(deckId) ?? []) visit(child.id)
  }
  visit(id)
  return ids
}

export function addableKinds(deck: TreeNode): { card: boolean; subDeck: boolean } {
  return { card: deck.children.length === 0, subDeck: deck.deck.cardCount === 0 }
}

export function moveTargets<T extends TreeNodeData>(all: readonly T[], id: string): T[] {
  const blocked = subtreeIds(all, id)
  return all.filter((candidate) => !blocked.has(candidate.id) && candidate.cardCount === 0)
}

export interface RootRow<T extends TreeNodeData> {
  deck: T
  subDecks: number
  cards: number
}

export function listRoots<T extends TreeNodeData>(all: readonly T[]): RootRow<T>[] {
  const known = new Set(all.map((deck) => deck.id))
  return all
    .filter((deck) => deck.parentId === null || !known.has(deck.parentId))
    .map((deck) => {
      const tree = buildTree(all, deck.id)
      return { deck, subDecks: tree?.subDeckTotal ?? 0, cards: tree?.cardTotal ?? deck.cardCount }
    })
}
