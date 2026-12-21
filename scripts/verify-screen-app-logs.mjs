// The app's own warnings during a verify-screen run (M39 39.5, docs/plans/2026-12-18-device-log-monitoring.md): a line the app logged at warn
// through createLogger reaches the console as "[logger] message" and fails the row, unless scripts/app-log-allow.mjs names it with a reason.
// Errors are left to the console column, which already fails them.

const APP_LINE = /^\[([a-z0-9][a-z0-9-]*)\] (.+)$/

export function appLogFailures(messages, allow, { signedIn = false } = {}) {
  return messages.flatMap((message) => {
    if (message.type !== 'warning') return []
    const firstLine = message.text.split('\n', 1)[0].trim()
    const match = APP_LINE.exec(firstLine)
    if (match === null) return []
    const allowed = allow.some((entry) => (signedIn || !entry.signedInOnly) && entry.pattern.test(firstLine))
    return allowed ? [] : [firstLine]
  })
}

export function logRunId(script, branch, now) {
  return `${script}:${branch === '' ? 'unknown' : branch}:${now}`
}
