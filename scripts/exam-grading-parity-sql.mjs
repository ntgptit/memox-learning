#!/usr/bin/env node
// Prints one SQL query that runs the grading cases the app shares with the server (exam_normalize_text and
// exam_answer_is_correct) and reports how many agree. Run by scripts/test-db.sh; the output can also be run on the
// production database (read only) to check its locale gives the same text rules.
// Usage: node scripts/exam-grading-parity-sql.mjs
// Expected result: matching = total, mismatches = '-'.
import { readFileSync } from 'node:fs'

const casesUrl = new URL('../apps/web/src/features/exams/domain/__fixtures__/exam-grading-cases.json', import.meta.url)
const { normalize, answers } = JSON.parse(readFileSync(casesUrl, 'utf8'))
const quote = (value) => `$j$${value}$j$`
const json = (value) => (value === null ? 'null::jsonb' : `${quote(JSON.stringify(value))}::jsonb`)

const rows = [
  ...normalize.map((c) => `(${quote(c.name)}, public.fc_exams_normalize_text(${quote(c.text)}) = ${quote(c.expected)})`),
  ...answers.map((c) => `(${quote(c.name)}, public.fc_exams_check_answer_is_correct(${quote(c.type)}, ${json(c.correct)}, ${json(c.answer)}) = ${c.expected})`),
]

console.log(`select count(*) filter (where agrees) as matching,
       count(*) as total,
       coalesce(string_agg(name, '; ') filter (where not agrees), '-') as mismatches
from (values
    ${rows.join(',\n    ')}
) as t(name, agrees);`)
