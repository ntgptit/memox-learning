import assert from 'node:assert/strict'
import { test } from 'node:test'

import { checkServeCommands } from './check-serve.mjs'

test('check:serve rebuilds the e2e build on every save and previews it on port 4173', () => {
  const [build, preview] = checkServeCommands({ port: 4173 })
  assert.deepEqual(build.args, ['exec', 'vite', 'build', '--watch', '--outDir', 'dist-e2e', '--emptyOutDir', '--logLevel', 'warn'])
  assert.equal(build.env.VITE_E2E, '1')
  assert.deepEqual(preview.args, ['exec', 'vite', 'preview', '--outDir', 'dist-e2e', '--port', '4173', '--strictPort', '--host', '127.0.0.1'])
  for (const command of [build, preview]) assert.match(command.cwd, /apps[\\/]web$/)
})
