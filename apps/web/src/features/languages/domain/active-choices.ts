export interface ChoiceRow {
  id: number | string
  is_active?: number | boolean | null
}

function isStopped(row: ChoiceRow): boolean {
  return row.is_active === 0 || row.is_active === false
}

export function activeChoices<T extends ChoiceRow>(rows: readonly T[], keep: ReadonlySet<string>): T[] {
  return rows.filter((row) => !isStopped(row) || keep.has(String(row.id)))
}
