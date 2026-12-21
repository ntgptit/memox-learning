import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { startServer } from './preview-server.mjs'

// A server that, like `pnpm exec vite preview`, runs as the child of a wrapper process: stopping only the wrapper left the server listening (the orphan
// previews of theme-gallery-check, seen 2026-12-02). stop() must end the whole group.
const WRAPPED_SERVER = ['-e', "require('child_process').spawn(process.execPath, ['-e', \"require('http').createServer((q, s) => s.end('ok')).listen(Number(process.argv[1]), '127.0.0.1')\", process.argv[1]], { stdio: 'ignore' }); setInterval(() => {}, 1000)", '{port}']

const answers = async (base) => { try { return (await fetch(base)).ok } catch { return false } }

describe('startServer', () => {
  it('resolves once the server answers, and stop() ends the wrapper and its child', async () => {
    const server = await startServer({ command: process.execPath, args: WRAPPED_SERVER, cwd: process.cwd() })
    assert.equal(await answers(server.base), true)
    await server.stop()
    assert.equal(await answers(server.base), false)
  })
})
