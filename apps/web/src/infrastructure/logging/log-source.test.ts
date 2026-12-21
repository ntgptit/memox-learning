import { describe, expect, it } from 'vitest'

import { readLogSource } from './log-source'

const human = { webdriver: false, e2eBuild: false, run: undefined }

describe('readLogSource', () => {
  it('takes the environment of the Vercel build', () => {
    expect(readLogSource({ ...human, buildEnv: 'production' })).toEqual({ env: 'production', automated: false })
    expect(readLogSource({ ...human, buildEnv: 'preview' })).toEqual({ env: 'preview', automated: false })
  })

  it('calls any other build local', () => {
    expect(readLogSource({ ...human, buildEnv: undefined }).env).toBe('local')
    expect(readLogSource({ ...human, buildEnv: 'development' }).env).toBe('local')
  })

  it('marks a browser driven by a test tool, or an e2e build, as automated', () => {
    expect(readLogSource({ ...human, buildEnv: 'local', webdriver: true }).automated).toBe(true)
    expect(readLogSource({ ...human, buildEnv: 'local', e2eBuild: true }).automated).toBe(true)
  })

  it('keeps the run id only for an automated run, and only when it is a short string', () => {
    expect(readLogSource({ buildEnv: 'local', webdriver: true, e2eBuild: false, run: 'verify-site:main:1' })).toEqual({ env: 'local', automated: true, run: 'verify-site:main:1' })
    expect(readLogSource({ ...human, buildEnv: 'local', run: 'verify-site:main:1' })).toEqual({ env: 'local', automated: false })
    expect(readLogSource({ buildEnv: 'local', webdriver: true, e2eBuild: false, run: 'x'.repeat(121) })).not.toHaveProperty('run')
    expect(readLogSource({ buildEnv: 'local', webdriver: true, e2eBuild: false, run: '' })).not.toHaveProperty('run')
    expect(readLogSource({ buildEnv: 'local', webdriver: true, e2eBuild: false, run: 7 })).not.toHaveProperty('run')
  })
})
