import { describe, expect, it } from 'vitest'

import { resolveBuildMeta } from './build-meta'

describe('resolveBuildMeta', () => {
  it('reads Cloudflare Workers Builds metadata for main and preview branches', () => {
    expect(resolveBuildMeta({ WORKERS_CI_COMMIT_SHA: '80af8d9a1f9d4743', WORKERS_CI_BRANCH: 'main' })).toEqual({
      version: '80af8d9',
      env: 'production',
    })
    expect(resolveBuildMeta({ WORKERS_CI_COMMIT_SHA: '1234567890abcdef', WORKERS_CI_BRANCH: 'feat/test' })).toEqual({
      version: '1234567',
      env: 'preview',
    })
  })

  it('supports Cloudflare Pages and Vercel fallbacks, defaulting to dev/local', () => {
    expect(resolveBuildMeta({ CF_PAGES_COMMIT_SHA: 'abcdef1234', CF_PAGES_BRANCH: 'main' })).toEqual({
      version: 'abcdef1',
      env: 'production',
    })
    expect(resolveBuildMeta({ VERCEL_GIT_COMMIT_SHA: 'fedcba9876', VERCEL_ENV: 'preview' })).toEqual({
      version: 'fedcba9',
      env: 'preview',
    })
    expect(resolveBuildMeta({})).toEqual({ version: 'dev', env: 'local' })
  })
})
