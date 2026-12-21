export interface ServerClock {
  anchor(serverIso: string): void
  now(): Date | null
}

export function createServerClock(monotonic: () => number): ServerClock {
  let anchored: { server: number; at: number } | null = null
  return {
    anchor(serverIso) {
      const server = Date.parse(serverIso)
      if (Number.isNaN(server)) return
      anchored = { server, at: monotonic() }
    },
    now() {
      return anchored === null ? null : new Date(anchored.server + (monotonic() - anchored.at))
    },
  }
}
