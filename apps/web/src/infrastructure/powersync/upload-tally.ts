export type UploadTally = Readonly<{
  uploaded: ReadonlyMap<string, number>
  rejected: ReadonlyMap<string, Readonly<{ count: number; codes: readonly string[] }>>
}>

type MutableTally = { uploaded: Map<string, number>; rejected: Map<string, { count: number; codes: string[] }> }

const tallies = new WeakMap<object, MutableTally>()

function tallyOf(database: object): MutableTally {
  let tally = tallies.get(database)
  if (tally === undefined) {
    tally = { uploaded: new Map(), rejected: new Map() }
    tallies.set(database, tally)
  }
  return tally
}

export type UploadOutcome = Readonly<{ uploaded: readonly string[]; rejected: readonly Readonly<{ table: string; code: string | undefined }>[] }>

export function recordUploadOutcome(database: object, outcome: UploadOutcome): void {
  const tally = tallyOf(database)
  for (const table of outcome.uploaded) tally.uploaded.set(table, (tally.uploaded.get(table) ?? 0) + 1)
  for (const { table, code } of outcome.rejected) {
    const entry = tally.rejected.get(table) ?? { count: 0, codes: [] }
    entry.count += 1
    if (code !== undefined && !entry.codes.includes(code)) entry.codes.push(code)
    tally.rejected.set(table, entry)
  }
}

export function hasUploadActivity(database: object): boolean {
  const tally = tallies.get(database)
  return tally !== undefined && (tally.uploaded.size > 0 || tally.rejected.size > 0)
}

export function takeUploadTally(database: object): UploadTally {
  const tally = tallyOf(database)
  tallies.set(database, { uploaded: new Map(), rejected: new Map() })
  return tally
}
