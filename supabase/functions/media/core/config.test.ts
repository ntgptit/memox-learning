import { describe, expect, it } from 'vitest'

import { ConfigError, readConfig } from './config.ts'

const GOOD: Record<string, string> = {
  R2_ACCOUNT_ID: 'acct123',
  R2_ACCESS_KEY_ID: 'AKIDEXAMPLE',
  R2_SECRET_ACCESS_KEY: 'sekret-value-that-must-not-leak',
  MEDIA_PUBLIC_BASE_URL: 'https://media.example.com/',
  MEDIA_ALLOWED_ORIGINS: 'https://app.example.com, http://localhost:5173/',
}
const env = (values: Record<string, string>) => (name: string) => values[name]

describe('readConfig', () => {
  it('reads the settings, trimming slashes and falling back to the default bucket names', () => {
    expect(readConfig(env(GOOD))).toEqual({
      accountId: 'acct123',
      accessKeyId: 'AKIDEXAMPLE',
      secretAccessKey: 'sekret-value-that-must-not-leak',
      draftBucket: 'studybloom-media-draft',
      publicBucket: 'studybloom-media-public',
      editionsBucket: 'memox-story-editions',
      publicBaseUrl: 'https://media.example.com',
      allowedOrigins: ['https://app.example.com', 'http://localhost:5173'],
      uploadTtlSeconds: 300,
      readTtlSeconds: 300,
      cleanupSecret: null,
      cdnPurge: null,
    })
  })

  it('takes bucket names, the cleanup secret and the CDN purge credential when given', () => {
    const config = readConfig(env({ ...GOOD, R2_BUCKET_DRAFT: 'd', R2_BUCKET_PUBLIC: 'p', R2_BUCKET_STORY_EDITIONS: 'e', MEDIA_CLEANUP_SECRET: 'x'.repeat(32), CF_ZONE_ID: 'zone', CF_API_TOKEN: 'token' }))
    expect(config).toMatchObject({ draftBucket: 'd', publicBucket: 'p', editionsBucket: 'e', cleanupSecret: 'x'.repeat(32), cdnPurge: { zoneId: 'zone', apiToken: 'token' } })
  })

  it('reports every problem at once, and never prints a value', () => {
    const failure = (() => {
      try {
        readConfig(env({ R2_SECRET_ACCESS_KEY: 'sekret-value-that-must-not-leak', MEDIA_PUBLIC_BASE_URL: 'http://insecure.example.com', MEDIA_ALLOWED_ORIGINS: '*', MEDIA_CLEANUP_SECRET: 'short', CF_ZONE_ID: 'zone' }))
      } catch (error) {
        return error
      }
      return null
    })()
    expect(failure).toBeInstanceOf(ConfigError)
    const problems = (failure as ConfigError).problems
    expect(problems).toEqual(
      expect.arrayContaining([
        'R2_ACCOUNT_ID is missing',
        'R2_ACCESS_KEY_ID is missing',
        'MEDIA_PUBLIC_BASE_URL must be an https URL',
        'MEDIA_ALLOWED_ORIGINS must list origins, not *',
        'MEDIA_CLEANUP_SECRET must be at least 32 characters',
        'CF_ZONE_ID and CF_API_TOKEN go together',
      ]),
    )
    expect((failure as ConfigError).message).not.toContain('sekret-value-that-must-not-leak')
    expect((failure as ConfigError).message).not.toContain('insecure.example.com')
  })

  it('needs at least one allowed origin', () => {
    expect(() => readConfig(env({ ...GOOD, MEDIA_ALLOWED_ORIGINS: ' , ' }))).toThrow(/MEDIA_ALLOWED_ORIGINS is missing/)
  })
})
