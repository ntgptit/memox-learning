// Reads the generated Supabase types (`database.type.ts`, from `supabase gen types` or the Supabase MCP) and writes the name and argument
// names of every routine in schema `public` as JSON. Used to check that the routine names and argument names the app sends exist in the
// live database (docs/plans/v1-db-adoption-wbs.md, 1.7 and 1.8). Only the argument NAMES matter here, not their types.
//
//   node scripts/extract-rpc-signatures.mjs <path to database.type.ts> [output.json]
import { readFileSync, writeFileSync } from 'node:fs'

const [input, output = 'docs/backend-migration/rpc-signatures.json'] = process.argv.slice(2)
if (input === undefined) {
  console.error('usage: node scripts/extract-rpc-signatures.mjs <database.type.ts> [output.json]')
  process.exit(2)
}

const text = readFileSync(input, 'utf8')
const start = text.indexOf('\n    Functions: {')
const end = text.indexOf('\n    Enums: {', start)
if (start < 0 || end < 0) throw new Error('could not find the Functions block of the public schema')
const block = text.slice(start, end)

/** Argument names of one `Args: ...` text: `never`, one object type, or a union of object types (overloads). */
function argumentLists(argsText) {
  const trimmed = argsText.trim()
  if (/^never\b/.test(trimmed)) return [[]]
  return [...trimmed.matchAll(/\{([^{}]*)\}/g)].map(([, body]) =>
    [...body.matchAll(/(?:^|[;,\s])([a-z_][a-z0-9_]*)(\?)?\s*:/g)].map(([, name, optional]) => ({ name, optional: optional === '?' })),
  )
}

const routines = {}
const headings = [...block.matchAll(/^ {6}([a-z_][a-z0-9_]*): \{/gm)]
headings.forEach((heading, index) => {
  const body = block.slice(heading.index, headings[index + 1]?.index ?? block.length)
  const args = /Args:\s*([\s\S]*?)\n?\s*Returns:/.exec(body)
  if (args === null) throw new Error(`no Args for ${heading[1]}`)
  routines[heading[1]] = { overloads: argumentLists(args[1]) }
})

const sorted = Object.fromEntries(Object.entries(routines).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(output, `${JSON.stringify({ source: input, count: Object.keys(sorted).length, routines: sorted }, null, 2)}\n`)
console.log(`${Object.keys(sorted).length} routines -> ${output}`)
