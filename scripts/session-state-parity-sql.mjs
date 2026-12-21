#!/usr/bin/env node
// Prints one SQL query that runs the shared snapshot cases of one validator
// against its SQL twin. Run the output in the Supabase SQL editor (or via MCP
// execute_sql) after changing either side.
// Usage: node scripts/session-state-parity-sql.mjs [snapshot]
//   snapshot: new-learning-v1 | new-learning-v2 | new-learning-v3 | new-learning-v4 (default) | repeat-v1
// Expected result: matching = total, mismatches = '-'.
import { readFileSync } from 'node:fs'

const SNAPSHOTS = {
  'new-learning-v1': { cases: 'new-learning-state-v1-cases.json', validator: 'public.fc_study_validate_new_learning_state_v1' },
  'new-learning-v2': { cases: 'new-learning-state-v2-cases.json', validator: 'public.fc_study_validate_new_learning_state_v2' },
  'new-learning-v3': { cases: 'new-learning-state-v3-cases.json', validator: 'public.fc_study_validate_new_learning_state_v3' },
  'new-learning-v4': { cases: 'new-learning-state-v4-cases.json', validator: 'public.fc_study_validate_new_learning_state_v4' },
  'repeat-v1': { cases: 'repeat-state-v1-cases.json', validator: 'public.fc_study_validate_repeat_state_v1' },
}
const name = process.argv[2] ?? 'new-learning-v4'
const snapshot = SNAPSHOTS[name]
if (snapshot === undefined) throw new Error(`Unknown snapshot "${name}"; expected one of ${Object.keys(SNAPSHOTS).join(', ')}`)

const casesUrl = new URL(`../apps/web/src/features/study/domain/__fixtures__/${snapshot.cases}`, import.meta.url)
const cases = JSON.parse(readFileSync(casesUrl, 'utf8'))
const quote = (value) => `$j$${JSON.stringify(value)}$j$`
const rows = cases
  .map((testCase) => `(${quote(testCase.name)}, ${testCase.valid}, ${quote(testCase.state)}::jsonb)`)
  .join(',\n    ')

console.log(`select count(*) filter (where expected = actual) as matching,
       count(*) as total,
       coalesce(string_agg(name, '; ') filter (where expected is distinct from actual), '-') as mismatches
from (
  select name, expected, ${snapshot.validator}(state) as actual
  from (values
    ${rows}
  ) as t(name, expected, state)
) as results;`)
