export function bestOf<S extends { scope: string; trend: readonly { maxScore: number }[] }>(scopes: readonly S[]): { scope: S; max: number } | null {
  const scope = scopes.find((candidate) => candidate.scope === 'full') ?? scopes[0]
  const max = scope?.trend.at(-1)?.maxScore
  return scope === undefined || max === undefined ? null : { scope, max }
}
