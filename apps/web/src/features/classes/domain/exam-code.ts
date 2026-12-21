const CODE_MAX = 40

export function examCodeFrom(title: string, taken: ReadonlySet<string>): string {
  const base =
    title
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, CODE_MAX)
      .replace(/-+$/, '') || 'de'
  if (!taken.has(base)) return base
  for (let suffix = 2; ; suffix++) {
    const tail = `-${suffix}`
    const candidate = `${base.slice(0, CODE_MAX - tail.length).replace(/-+$/, '')}${tail}`
    if (!taken.has(candidate)) return candidate
  }
}
