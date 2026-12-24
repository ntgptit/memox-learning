// mark-explanations.mjs — lists the printed explanations of a chapter in `explanation`, so the app can draw them in the reader's language.
// Reads <unit>.document.json with its <unit>.<lang>.translations.json files; changes only `explanation`; running it again changes nothing.
// Texts that mix both languages in a way the tool cannot judge are printed for a person: add the key to `explanation.keys`, or list it in
// <unit>.explanation-review.json as { "learning": ["<key>"] } when it belongs to the language being learnt.
// Usage: node --experimental-strip-types tools/ebook-pipeline/mark-explanations.mjs [--write] <unit-XX.document.json> [...]
// Exit code 1 while a text still waits for a person.
import fs from 'node:fs'
import path from 'node:path'

import { runMain } from './books.mjs'
import { formatCoverage, checkExplanations, markExplanations, readUnitExplanationInputs } from './explanation-marks.mjs'
import { loadKitSchema } from './strict-schema-guard.mjs'

await runMain(async () => {
  const args = process.argv.slice(2)
  const write = args.includes('--write')
  const files = args.filter((arg) => !arg.startsWith('--'))
  const unknown = args.filter((arg) => arg.startsWith('--') && arg !== '--write')
  if (files.length === 0 || unknown.length > 0) throw new Error('Usage: mark-explanations.mjs [--write] <unit-XX.document.json> [...]')

  const schema = await loadKitSchema()
  let waiting = 0
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
    const doc = JSON.parse(source)
    const { translations, learning } = readUnitExplanationInputs(path.dirname(file), path.basename(file, '.document.json'))
    const { document, review } = markExplanations(schema, doc, translations, { learning })
    const { coverage } = checkExplanations(schema, document, translations, { learning })
    waiting += review.length
    console.log(`${file}: ${String(document.explanation?.keys.length ?? 0)} explanation(s); translated: ${formatCoverage(coverage) || 'none'}`)
    const printed = schema.extractPrintedTexts(doc)
    for (const key of review) console.log(`  read this one: ${key} | ${printed.get(key)}`)
    if (!write || JSON.stringify(document) === JSON.stringify(doc)) continue
    const indent = /^\{\r?\n([ \t]+)/.exec(source)?.[1]
    fs.writeFileSync(file, JSON.stringify(document, null, indent) + (source.endsWith('\n') ? '\n' : ''))
  }
  if (waiting > 0) process.exitCode = 1
})
