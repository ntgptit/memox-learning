export function nth(name: string, index: number): string {
  return index === 0 ? name : `${name}-${index + 1}`
}

export function partOf(parent: string | undefined, name: string): string | undefined {
  return parent === undefined ? undefined : `${parent}/${name}`
}
