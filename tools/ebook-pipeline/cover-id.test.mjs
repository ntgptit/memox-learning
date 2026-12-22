import assert from 'node:assert/strict'
import { resolveCoverId } from './cover-id.mjs'

const ok = (id, status) => ({ results: [{ id, status }], summary: { failed: 0 } })
const nf = (id) => ({ results: [{ id, status: 'failed', errorCode: 'not_found' }], summary: { failed: 1 } })
const run = async (reusedId, publishFn) => {
  const calls = { upload: 0, saved: [] }
  const id = await resolveCoverId({
    reusedId,
    publish: publishFn,
    upload: async () => {
      calls.upload++
      return 'new-id'
    },
    saveId: async (x) => calls.saved.push(x),
  })
  return { id, ...calls }
}

assert.deepEqual(await run('old', async (id) => ok(id, 'already_published')), { id: 'old', upload: 0, saved: [] })
assert.deepEqual(await run('old', async (id) => (id === 'old' ? nf(id) : ok(id, 'published'))), { id: 'new-id', upload: 1, saved: ['new-id'] })
assert.deepEqual(await run(null, async (id) => ok(id, 'published')), { id: 'new-id', upload: 1, saved: ['new-id'] })
await assert.rejects(run('old', async (id) => ({ results: [{ id, status: 'failed', errorCode: 'forbidden' }], summary: { failed: 1 } })))
await assert.rejects(run(null, async (id) => nf(id)))
console.log('cover-id tests: 5 passed')
