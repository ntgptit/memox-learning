// `verify:screen --routes-file <file>` (WP 24.2w): a whole-site run from the list `python3 -m ui_inventory routes` generates
// (docs/runbooks/verify-screen.md, "Đo toàn site"). A line is a route, then the flags it needs; `#` starts a comment. Lines with the same flags
// become one `--routes` run (one browser, one seed), in the order their flags first appear; the flags given on the command line apply to every run.

/** The verify-screen argument lists of a routes file: one per distinct set of line flags. `--out <dir>` becomes `<dir>/group-<n>` per run. */
export function routesFileRuns(text, cliArgv) {
  if (cliArgv.includes('--route') || cliArgv.includes('--routes')) throw new Error('--routes-file takes the routes from the file: drop --route and --routes')
  const groups = new Map()
  text.split('\n').forEach((raw, index) => {
    const line = raw.trim()
    if (line === '' || line.startsWith('#')) return
    const where = `line ${index + 1} (${line})`
    // A value with spaces is written in double quotes ("--click "Sửa hồ sơ"", a state recipe of docs/screens/route-samples.yaml).
    if ((line.match(/"/g) ?? []).length % 2 !== 0) throw new Error(`${where}: an unclosed double quote`)
    const [route, ...flags] = [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((match) => match[1] ?? match[2])
    if (!route.startsWith('/')) throw new Error(`${where}: a route must start with "/"`)
    if (route.includes(',')) throw new Error(`${where}: a route with a comma cannot be passed to --routes`)
    const key = flags.join(' ')
    if (!groups.has(key)) groups.set(key, { flags, routes: [] })
    groups.get(key).routes.push(route)
  })
  if (groups.size === 0) throw new Error('--routes-file: the file has no route')
  const out = cliArgv.indexOf('--out')
  return [...groups.values()].map(({ flags, routes }, index) => {
    const cli = out === -1 ? cliArgv : cliArgv.map((value, position) => (position === out + 1 ? `${value.replace(/\/$/, '')}/group-${index + 1}` : value))
    return [...flags, ...cli, '--routes', routes.join(',')]
  })
}

/** `{ file, rest }` when the command line has `--routes-file <file>` (rest: every other argument), else null. */
export function splitRoutesFileArg(argv) {
  const at = argv.indexOf('--routes-file')
  if (at === -1) return null
  const file = argv[at + 1]
  if (file === undefined || file.startsWith('--')) throw new Error('Missing value for --routes-file')
  return { file, rest: [...argv.slice(0, at), ...argv.slice(at + 2)] }
}

/** The closing table of a whole-site run: each route's verdict over every group, then how many are clean. */
export function formatSiteSummary(results) {
  const lines = results.map(({ route, problems }) => `  ${problems === 0 ? 'clean' : `${problems} problem(s)`}  ${route}`)
  return ['SITE SUMMARY', ...lines, `${results.filter((result) => result.problems === 0).length}/${results.length} routes clean`].join('\n')
}
